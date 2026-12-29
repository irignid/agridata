import { useEffect, useRef, useState } from 'react';

const ROW = 32;
const pad = (n) => String(n).padStart(2, '0');

/** One rolling cylinder, like a phone alarm picker: scroll, swipe, drag, tap or use the arrow keys. */
export default function TimeWheel({ count, value, onChange, label }) {
  const box = useRef(null);
  const drag = useRef(null);
  const [pos, setPos] = useState(value);

  useEffect(() => {
    const el = box.current;
    if (!drag.current && Math.round(el.scrollTop / ROW) !== value) el.scrollTop = value * ROW;
  }, [value]);

  const go = (i) => { box.current.scrollTop = Math.min(Math.max(i, 0), count - 1) * ROW; };
  const onScroll = () => {
    const p = box.current.scrollTop / ROW;
    setPos(p);
    const next = Math.min(Math.max(Math.round(p), 0), count - 1);
    if (next !== value) {
      onChange(next);
      navigator.vibrate?.(5);
    }
  };
  const end = () => {
    if (!drag.current) return;
    drag.current = null;
    box.current.style.scrollSnapType = '';
    go(value);
  };

  return (
    <div
      ref={box}
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={count - 1}
      onScroll={onScroll}
      onKeyDown={(e) => {
        const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
        if (step) { e.preventDefault(); go(value + step); }
      }}
      onPointerDown={(e) => {
        if (e.pointerType !== 'mouse') return; // touch already scrolls natively
        drag.current = { y: e.clientY, top: box.current.scrollTop };
        box.current.style.scrollSnapType = 'none';
      }}
      onPointerMove={(e) => { if (drag.current) box.current.scrollTop = drag.current.top + drag.current.y - e.clientY; }}
      onPointerUp={end}
      onPointerLeave={end}
      className="h-40 w-16 cursor-grab select-none snap-y snap-mandatory overflow-y-scroll [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div style={{ paddingBlock: ROW * 2 }}>
        {Array.from({ length: count }, (_, i) => {
          const off = i - pos;
          return (
            <div
              key={i}
              onClick={() => go(i)}
              className="snap-center text-center text-2xl font-semibold tabular-nums leading-8 text-white"
              style={{
                height: ROW,
                transform: `perspective(300px) rotateX(${Math.max(-80, Math.min(80, -off * 28))}deg)`,
                opacity: Math.max(0.08, 1 - Math.abs(off) * 0.38),
              }}
            >
              {pad(i)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
