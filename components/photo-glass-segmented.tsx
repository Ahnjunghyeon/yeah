"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Pencil, Type } from "lucide-react";
import type { GameType } from "@/lib/game";
type Phase = "idle" | "pressing" | "dragging" | "settling";
/** One persistent glass selection follows the pointer; the labels stay fixed. */
export function PhotoGlassSegmented({ value, onChange }: { value: GameType; onChange: (value: GameType) => void }) {
  const selected = value === "drawing" ? 1 : 0;
  const root = useRef<HTMLDivElement>(null);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const centers = useRef([0, 0]), x = useRef(0), target = useRef(0), frame = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduced = useRef(false), selectedRef = useRef(selected), phaseRef = useRef<Phase>("idle");
  const active = useRef<{ id: number; startX: number; index: number; dragged: boolean } | null>(null);
  const [phase, setPhase] = useState<Phase>("idle"), [preview, setPreview] = useState(selected);
  function changePhase(next: Phase) { phaseRef.current = next; setPhase(next); }
  function clearTimer() { if (timer.current) clearTimeout(timer.current); timer.current = null; }
  function paint() { root.current?.style.setProperty("--lens-x", `${x.current}px`); }
  function travel(next: number) {
    target.current = next;
    if (reduced.current) { cancelAnimationFrame(frame.current); frame.current = 0; x.current = next; paint(); return; }
    if (frame.current) return;
    let last: number | null = null;
    const tick = (now: number) => {
      const elapsed = last === null ? 0 : Math.min(now - last, 64); last = now;
      x.current += (target.current - x.current) * (1 - Math.exp(-elapsed / (phaseRef.current === "dragging" ? 44 : 80)));
      paint();
      if (Math.abs(target.current - x.current) > .08) frame.current = requestAnimationFrame(tick);
      else { x.current = target.current; paint(); frame.current = 0; }
    };
    frame.current = requestAnimationFrame(tick);
  }
  function settle(index: number, commit: boolean) {
    clearTimer(); setPreview(index); changePhase("settling"); travel(centers.current[index]);
    if (commit && index !== selectedRef.current) { selectedRef.current = index; onChange(index ? "drawing" : "word"); }
    timer.current = setTimeout(() => changePhase("idle"), reduced.current ? 0 : 410);
  }
  useEffect(() => {
    const element = root.current; if (!element) return;
    const measure = () => {
      buttons.current.forEach((button, i) => { if (button) centers.current[i] = button.offsetLeft + button.offsetWidth / 2; });
      element.style.setProperty("--segment-width", `${buttons.current[0]?.offsetWidth ?? 114}px`);
      target.current = centers.current[selectedRef.current]; x.current = target.current; paint();
    };
    const observer = new ResizeObserver(measure); observer.observe(element); measure();
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (selectedRef.current !== selected) {
      selectedRef.current = selected;
      setPreview(selected);
      travel(centers.current[selected]);
    }
    // travel reads current refs and stays continuous when a parent changes selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      reduced.current = media.matches || document.documentElement.dataset.reduceMotion === "true";
      if (reduced.current) { cancelAnimationFrame(frame.current); frame.current = 0; x.current = target.current; paint(); }
    };
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-reduce-motion"] });
    media.addEventListener("change", sync); sync();
    return () => { observer.disconnect(); media.removeEventListener("change", sync); cancelAnimationFrame(frame.current); clearTimer(); };
  }, []);
  useEffect(() => {
    const stop = () => {
      if (!active.current) return;
      active.current = null;
      settle(selectedRef.current, false);
    };
    const hidden = () => { if (document.visibilityState === "hidden") stop(); };
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", hidden);
    return () => { window.removeEventListener("blur", stop); document.removeEventListener("visibilitychange", hidden); };
    // Both settle and travel operate on refs; the blur handler needs no render-time values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function down(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    const button = (event.target as Element).closest<HTMLButtonElement>("button[data-index]"); if (!button) return;
    clearTimer(); active.current = { id:event.pointerId, startX:event.clientX, index:Number(button.dataset.index), dragged:false };
    event.currentTarget.setPointerCapture(event.pointerId); setPreview(selectedRef.current); changePhase("pressing");
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const pointer = active.current; if (!pointer || pointer.id !== event.pointerId) return;
    if (Math.abs(event.clientX - pointer.startX) >= 8) pointer.dragged = true;
    if (!pointer.dragged) return;
    changePhase("dragging");
    const next = Math.max(centers.current[0], Math.min(centers.current[1], event.clientX - event.currentTarget.getBoundingClientRect().left));
    setPreview(next > (centers.current[0] + centers.current[1]) / 2 ? 1 : 0); travel(next);
  }
  function up(event: PointerEvent<HTMLDivElement>) {
    const pointer = active.current; if (!pointer || pointer.id !== event.pointerId) return; active.current = null;
    const rect = event.currentTarget.getBoundingClientRect();
    const cancelled = event.clientY < rect.top - 32 || event.clientY > rect.bottom + 32;
    const index = pointer.dragged ? (event.clientX - rect.left > (centers.current[0] + centers.current[1]) / 2 ? 1 : 0) : pointer.index;
    settle(cancelled ? selectedRef.current : index, !cancelled);
    event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function cancel() { if (active.current) { active.current = null; settle(selectedRef.current, false); } }
  function key(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") next = 1 - index;
    else if (event.key === "Home") next = 0; else if (event.key === "End") next = 1; else return;
    event.preventDefault(); buttons.current[next]?.focus(); settle(next, true);
  }
  return <div ref={root} className={`photo-glass-segmented phase-${phase}`} role="tablist" aria-label="게임 종류" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onLostPointerCapture={cancel}>
    <span className="photo-glass-lens" aria-hidden="true"><span className="photo-glass-surface"><i/></span></span>
    {(["단어","그림"] as const).map((label,index)=><button key={label} ref={node=>{buttons.current[index]=node;}} id={`game-tab-${index}`} data-index={index} type="button" role="tab" aria-selected={selected===index} aria-controls="challenge-editor" tabIndex={selected===index?0:-1} className={(phase==="idle"?selected:preview)===index?"is-preview":""} onKeyDown={event=>key(event,index)} onClick={event=>{if(event.detail===0)settle(index,true);}}>{index?<Pencil size={24} strokeWidth={1.9}/>:<Type size={24} strokeWidth={1.9}/>}<span>{label}</span></button>)}
  </div>;
}
