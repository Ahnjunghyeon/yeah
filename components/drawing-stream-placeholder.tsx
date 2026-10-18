export function DrawingStreamPlaceholder({
  title = "아직 그림을 그리지 않았어요!",
  detail = "그림이 그려지면 여기에 바로 보여요.",
  animated = true,
}: {
  title?: string;
  detail?: string;
  animated?: boolean;
}) {
  return <div className={`drawing-stream-placeholder ${animated ? "is-animated" : ""}`} role="status" aria-live="polite">
    <svg viewBox="0 0 120 54" aria-hidden="true" focusable="false">
      <path className="stream-line stream-line-base" d="M8 40c12-2 14-19 25-19s8 16 18 15 11-22 22-22 9 19 19 18 11-9 20-9" />
      <path className="stream-line stream-line-draw" d="M8 40c12-2 14-19 25-19s8 16 18 15 11-22 22-22 9 19 19 18 11-9 20-9" />
    </svg>
    <span className="drawing-stream-copy"><strong>{title}</strong><small>{detail}</small></span>
    {animated && <span className="drawing-stream-dots" aria-hidden="true"><i /><i /><i /></span>}
  </div>;
}
