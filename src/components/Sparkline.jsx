/** A tiny line of recent values (no axes): just the shape of the trend. Nothing is drawn for fewer than two points. */
export default function Sparkline({ values, label, className = '' }) {
  const v = (values ?? []).filter(Number.isFinite);
  if (v.length < 2) return null;
  const min = Math.min(...v);
  const span = Math.max(...v) - min || 1;
  const points = v.map((x, i) => `${((i / (v.length - 1)) * 100).toFixed(2)},${(22 - ((x - min) / span) * 20).toFixed(2)}`).join(' ');
  return (
    <svg viewBox="0 0 100 24" preserveAspectRatio="none" className={`h-6 w-full ${className}`} role="img" aria-label={label}>
      <polyline fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" points={points} />
    </svg>
  );
}
