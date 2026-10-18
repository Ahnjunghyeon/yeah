"use client";

import { memo, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Eraser, Palette, RotateCcw, Undo2, X } from "lucide-react";
import type { BrushStyle, Point, Stroke } from "@/lib/game";

const QUICK_COLORS = ["#24283b", "#6246ea", "#ff6b5e", "#f5b642", "#2db7a3"];
const RECENT_COLORS_KEY = "ye:drawing-recent-colors";
const PALETTE_GROUPS = [
  { name: "기본 · 무채색", colors: ["#ffffff", "#f4f4f5", "#d4d4d8", "#a1a1aa", "#71717a", "#52525b", "#3f3f46", "#24283b", "#18181b", "#09090b"] },
  { name: "빨강 · 분홍", colors: ["#ffe4e6", "#fecdd3", "#fda4af", "#fb7185", "#ff6b5e", "#ef4444", "#dc2626", "#be123c", "#ed4078", "#db2777"] },
  { name: "주황 · 노랑", colors: ["#ffedd5", "#fed7aa", "#fdba74", "#fb923c", "#ea580c", "#fef08a", "#f3d977", "#f5b642", "#eab308", "#a16207"] },
  { name: "초록 · 청록", colors: ["#dcfce7", "#bbf7d0", "#86efac", "#4ade80", "#16a34a", "#bdd489", "#72c78a", "#2db7a3", "#0d9488", "#115e59"] },
  { name: "파랑 · 보라", colors: ["#dbeafe", "#93c5fd", "#5f9ee9", "#3165d4", "#1d4ed8", "#9adbe8", "#c4b5fd", "#a78bfa", "#6246ea", "#7e22ce"] },
  { name: "피부 · 갈색", colors: ["#fff1dc", "#f4d6b8", "#eab98f", "#d89b70", "#b97850", "#925b3b", "#735d48", "#5b3b2a", "#a86955", "#6b4b48"] },
];
const BRUSHES: { value: BrushStyle; label: string }[] = [
  { value: "pen", label: "펜" }, { value: "marker", label: "마커" }, { value: "highlighter", label: "형광펜" }, { value: "dashed", label: "점선" }, { value: "eraser", label: "지우개" },
];

const StrokeLines = memo(function StrokeLines({ stroke, aspect }: { stroke: Stroke; aspect: number }) {
  const height = 500 / aspect;
  const color = stroke.style === "eraser" ? "#ffffff" : stroke.color;
  const common = { stroke: color, strokeLinecap: stroke.style === "marker" ? "square" as const : "round" as const, strokeLinejoin: "round" as const, opacity: stroke.style === "highlighter" ? .38 : 1 };
  if (stroke.pressures?.length === stroke.points.length && stroke.style !== "dashed" && stroke.style !== "highlighter") {
    return <g>{stroke.points.slice(1).map((point, i) => <line key={i} x1={stroke.points[i][0] * 500} y1={stroke.points[i][1] * height} x2={point[0] * 500} y2={point[1] * height} strokeWidth={stroke.width * (.55 + ((stroke.pressures![i] + stroke.pressures![i + 1]) / 2) * .9)} {...common} />)}</g>;
  }
  return <polyline points={stroke.points.map(([x, y]) => `${x * 500},${y * height}`).join(" ")} fill="none" strokeWidth={stroke.width} strokeDasharray={stroke.style === "dashed" ? `${stroke.width * 1.8} ${stroke.width * 1.5}` : undefined} {...common} />;
});

export function StrokeArt({ strokes, aspect = 500 / 340, className = "" }: { strokes: Stroke[]; aspect?: number; className?: string }) {
  return <svg className={className} viewBox={`0 0 500 ${500 / aspect}`} preserveAspectRatio="xMidYMid meet" style={{ aspectRatio: String(aspect) }} role="img" aria-label="친구가 그린 그림">
    {strokes.map((stroke, i) => <StrokeLines key={i} stroke={stroke} aspect={aspect} />)}
  </svg>;
}

export function DrawingBoard({ strokes, onChange, aspect, onAspectChange, onLiveStroke, lockedStrokes = 0, maxNewStrokes = 100, maxNewPoints = 3000 }: { strokes: Stroke[]; onChange: (strokes: Stroke[]) => void; aspect: number; onAspectChange: (aspect: number) => void; onLiveStroke?: (stroke: Stroke | null, index: number, aspect: number) => void; lockedStrokes?: number; maxNewStrokes?: number; maxNewPoints?: number }) {
  const [open, setOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [live, setLive] = useState<Stroke | null>(null);
  const [color, setColor] = useState(QUICK_COLORS[0]);
  const [recentColors, setRecentColors] = useState<string[]>([]);
  function openEditor() {
    try {
      const stored = JSON.parse(localStorage.getItem(RECENT_COLORS_KEY) || "[]");
      if (Array.isArray(stored)) setRecentColors(stored.filter((item): item is string => typeof item === "string" && /^#[0-9a-f]{6}$/i.test(item)).slice(0, 8));
    } catch { /* Keep the default colors if storage is unavailable. */ }
    setOpen(true);
  }
  const [width, setWidth] = useState(6);
  const [brush, setBrush] = useState<BrushStyle>("pen");
  const svgRef = useRef<SVGSVGElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const current = useRef<Stroke | null>(null);
  const activePointer = useRef<number | null>(null);
  const aspectRef = useRef(aspect);
  useEffect(() => { aspectRef.current = aspect; }, [aspect]);
  const lastLiveSent = useRef(0);
  const strokesRef = useRef(strokes);
  useEffect(() => { strokesRef.current = strokes; }, [strokes]);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    doneRef.current?.focus();
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setPaletteOpen(false); setOpen(false); } };
    window.addEventListener("keydown", escape);
    const surface = svgRef.current;
    const launcher = launcherRef.current;
    const blockScroll = (event: TouchEvent) => event.preventDefault();
    surface?.addEventListener("touchmove", blockScroll, { passive: false });
    const resize = new ResizeObserver(entries => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.height && strokesRef.current.length === 0 && activePointer.current === null) {
        const nextAspect = Math.max(.3, Math.min(6, rect.width / rect.height));
        if (Math.abs(nextAspect - aspectRef.current) > .02) { aspectRef.current = nextAspect; onAspectChange(nextAspect); }
      }
    });
    if (frameRef.current) resize.observe(frameRef.current);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", escape); surface?.removeEventListener("touchmove", blockScroll); resize.disconnect(); launcher?.focus(); };
  }, [open, onAspectChange]);

  function point(event: React.PointerEvent<SVGSVGElement>): Point {
    const rect = svgRef.current!.getBoundingClientRect();
    return [Math.round(Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) * 10000) / 10000, Math.round(Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) * 10000) / 10000];
  }
  function start(event: React.PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary || activePointer.current !== null || strokesRef.current.length >= Math.min(100, lockedStrokes + maxNewStrokes) || strokesRef.current.slice(lockedStrokes).reduce((sum, stroke) => sum + stroke.points.length, 0) >= maxNewPoints - 2 || strokesRef.current.reduce((sum, stroke) => sum + stroke.points.length, 0) >= 2998) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId);
    activePointer.current = event.pointerId;
    current.current = { color: brush === "eraser" ? "#ffffff" : color, width, style: brush, points: [point(event)], ...(event.pointerType === "pen" ? { pressures: [Math.round((event.pressure || .5) * 100) / 100] } : {}) };
    setLive({ ...current.current });
    onLiveStroke?.(current.current, strokesRef.current.length, aspect);
  }
  function move(event: React.PointerEvent<SVGSVGElement>) {
    const stroke = current.current;
    if (!stroke || activePointer.current !== event.pointerId || stroke.points.length >= 400) return;
    event.preventDefault();
    if (strokesRef.current.reduce((sum, item) => sum + item.points.length, 0) + stroke.points.length >= 2999 || strokesRef.current.slice(lockedStrokes).reduce((sum, item) => sum + item.points.length, 0) + stroke.points.length >= maxNewPoints - 1) return;
    const next = point(event);
    const last = stroke.points.at(-1)!;
    if (Math.abs(next[0] - last[0]) + Math.abs(next[1] - last[1]) < .0015) return;
    stroke.points.push(next);
    stroke.pressures?.push(Math.round((event.pressure || .5) * 100) / 100);
    setLive({ ...stroke, points: [...stroke.points], pressures: stroke.pressures ? [...stroke.pressures] : undefined });
    if (onLiveStroke && performance.now() - lastLiveSent.current > 120) {
      lastLiveSent.current = performance.now();
      onLiveStroke(stroke, strokesRef.current.length, aspect);
    }
  }
  function end(event: React.PointerEvent<SVGSVGElement>) {
    if (activePointer.current !== event.pointerId) return;
    activePointer.current = null;
    if (!current.current) return;
    const stroke = current.current;
    if (stroke.points.length === 1) { stroke.points.push([Math.min(1, stroke.points[0][0] + .001), stroke.points[0][1]]); stroke.pressures?.push(stroke.pressures[0]); }
    const index = strokesRef.current.length;
    const next = [...strokesRef.current, stroke];
    // A quick second touch must see the completed first stroke before React commits.
    strokesRef.current = next;
    current.current = null;
    onChange(next); onLiveStroke?.(null, index, aspect); setLive(null);
  }
  function cancel(event: React.PointerEvent<SVGSVGElement>) {
    if (activePointer.current !== event.pointerId) return;
    activePointer.current = null;
    onLiveStroke?.(null, strokesRef.current.length, aspect); current.current = null; setLive(null);
  }
  function lostCapture(event: React.PointerEvent<SVGSVGElement>) {
    if (activePointer.current === event.pointerId) end(event);
  }
  function replaceStrokes(next: Stroke[]) { strokesRef.current = next; onChange(next); }
  function rememberColor(next: string) {
    const updated = [next, ...recentColors.filter(item => item !== next)].slice(0, 8);
    setRecentColors(updated);
    try { localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(updated)); } catch { /* recent colors remain available for this session */ }
  }
  function chooseColor(next: string, close = true) { setColor(next); rememberColor(next); if (brush === "eraser") setBrush("pen"); if (close) setPaletteOpen(false); }
  const quickColors = [...recentColors.slice(0, 5), ...QUICK_COLORS.filter(item => !recentColors.slice(0, 5).includes(item)).slice(0, Math.max(0, 5 - recentColors.slice(0, 5).length))];

  return <div className="drawing-wrap drawing-launcher">
    <button ref={launcherRef} type="button" className="drawing-preview" onClick={openEditor} aria-label="전체 화면에서 그림 그리기">
      {strokes.length ? <StrokeArt strokes={strokes} aspect={aspect} className="preview-art" /> : <span className="preview-placeholder">✎<small>여기를 눌러 크게 그려 주세요</small></span>}
      <span className="preview-edit">{strokes.length ? "그림 이어 그리기 ↗" : "전체 화면으로 그리기 ↗"}</span>
    </button>
    {open && createPortal(<div className="drawing-editor" role="dialog" aria-modal="true" aria-label="전체 화면 그림 편집기">
      <div className="editor-header"><div><b>그림 그리기</b><small>{lockedStrokes ? `앞사람 그림 위에 내 선을 추가해요 · ${strokes.length - lockedStrokes}/${maxNewStrokes}획` : "손가락이나 펜으로 자유롭게 그려요"}</small></div><button ref={doneRef} type="button" className="editor-done" onClick={() => { setPaletteOpen(false); setOpen(false); }}><Check size={18} /> 완료</button></div>
      <div className="editor-canvas" ref={frameRef}><svg ref={svgRef} viewBox={`0 0 500 ${500 / aspect}`} preserveAspectRatio="none" className="draw-surface" aria-label="그리기 캔버스" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={cancel} onLostPointerCapture={lostCapture}>
        <rect width="500" height={500 / aspect} fill="transparent" pointerEvents="all" />
        {[...strokes, ...(live ? [live] : [])].map((stroke, i) => <StrokeLines key={i} stroke={stroke} aspect={aspect} />)}
      </svg>{strokes.length === 0 && !live && <span className="canvas-placeholder">크게 그려볼까요? ✎</span>}</div>
      <div className="editor-toolbar">
        <div className="editor-brushes" aria-label="펜 모양">{BRUSHES.map(item => <button type="button" key={item.value} className={brush === item.value ? "selected" : ""} aria-pressed={brush === item.value} onClick={() => setBrush(item.value)}>{item.value === "eraser" && <Eraser size={15} />}{item.label}</button>)}</div>
        <div className="editor-width"><label htmlFor="brush-width">굵기 <strong>{Number.isInteger(width) ? width : width.toFixed(1)}</strong></label><input id="brush-width" type="range" min="2" max="32" step="0.1" value={width} onChange={event => setWidth(Math.round(Number(event.target.value) * 10) / 10)} style={{ background: `linear-gradient(90deg, var(--g-accent, #aa2c4b) ${((width - 2) / 30) * 100}%, var(--g-track, #e9dfd5) ${((width - 2) / 30) * 100}%)` }} /><span className="width-preview" style={{ width: Math.max(7, width), height: Math.max(7, width), background: brush === "eraser" ? "#fff" : color }} /></div>
        <div className="editor-bottom"><div className="recent-color-tray"><div className="color-options" aria-label="최근 색상">{quickColors.map((item, index) => <button type="button" key={item} className={`${color === item && brush !== "eraser" ? "selected" : ""} ${index === 0 ? "most-recent" : ""}`} style={{ background: item }} onClick={() => chooseColor(item)} aria-label={`최근 색상 ${item}`} aria-pressed={color === item && brush !== "eraser"} />)}</div><button type="button" className="palette-trigger" onClick={() => setPaletteOpen(!paletteOpen)} aria-expanded={paletteOpen} aria-label="상세 색상 팔레트"><Palette size={19} /></button></div><span className="tool-spacer" /><button type="button" className="tool-button" onClick={() => replaceStrokes(strokesRef.current.slice(0, -1))} disabled={strokes.length <= lockedStrokes} aria-label="한 획 되돌리기"><Undo2 size={19} /></button><button type="button" className="tool-button" onClick={() => replaceStrokes(strokesRef.current.slice(0, lockedStrokes))} disabled={strokes.length <= lockedStrokes} aria-label={lockedStrokes ? "내 그림 지우기" : "모두 지우기"}><RotateCcw size={19} /></button></div>
        {paletteOpen && <div className="palette-popover"><div className="palette-title"><strong>색상 고르기</strong><button type="button" onClick={() => setPaletteOpen(false)} aria-label="팔레트 닫기"><X size={18} /></button></div><div className="palette-scroll">{recentColors.length > 0 && <div className="palette-section"><b>최근 사용</b><div className="palette-grid">{recentColors.map(item => <button type="button" key={item} className={color === item ? "current" : ""} style={{ background: item }} onClick={() => chooseColor(item)} aria-label={`최근 색상 ${item}`} aria-pressed={color === item} />)}</div></div>}{PALETTE_GROUPS.map(group => <div className="palette-section" key={group.name}><b>{group.name}</b><div className="palette-grid">{group.colors.map(item => <button type="button" key={item} className={color === item ? "current" : ""} style={{ background: item }} onClick={() => chooseColor(item)} aria-label={`${group.name} 색상 ${item}`} aria-pressed={color === item} />)}</div></div>)}</div><label className="custom-color">직접 고르기 <input type="color" value={color} onChange={event => { setColor(event.target.value); if (brush === "eraser") setBrush("pen"); }} onBlur={() => rememberColor(color)} /></label></div>}
      </div>
    </div>, document.body)}
  </div>;
}
