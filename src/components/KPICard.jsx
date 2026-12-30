import { useEffect, useRef, useState } from 'react';
import { animate, motion } from 'framer-motion';

const ACCENTS = {
  emerald: 'bg-emerald-400/10 text-emerald-300',
  amber: 'bg-amber-400/10 text-amber-300',
  sky: 'bg-sky-400/10 text-sky-300',
};

function CountUp({ value, format }) {
  const [v, setV] = useState(0);
  const prevRef = useRef(0);
  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = value;
    const controls = animate(from, value, { duration: 0.9, ease: 'easeOut', onUpdate: setV });
    return () => controls.stop();
  }, [value]);
  return <>{format(v)}</>;
}

/** `numeric` animates a count-up; otherwise `value` is shown as text. */
export default function KPICard({ icon, label, value, numeric, format = (n) => String(Math.round(n)), sub, accent = 'emerald', delay = 0, progress, image, className = '' }) {
  const [failed, setFailed] = useState(null); // the link that did not load (expired or missing)
  const photo = image && image !== failed ? image : null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: 'easeOut' }}
      whileHover={{ y: -2 }}
      className={`glass relative isolate overflow-hidden rounded-2xl p-4 ${className}`}
    >
      {photo && (
        <img
          key={photo}
          src={photo}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailed(photo)}
          className="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-3/5 object-cover opacity-75 [mask-image:linear-gradient(to_right,transparent,rgba(0,0,0,0.35)_30%,black_65%)] [-webkit-mask-image:linear-gradient(to_right,transparent,rgba(0,0,0,0.35)_30%,black_65%)]"
        />
      )}
      <div className="flex items-center gap-2.5 text-xs font-medium uppercase tracking-wide text-emerald-100/60">
        <span className={`grid h-7 w-7 place-items-center rounded-lg ${ACCENTS[accent]}`}>{icon}</span>
        {label}
      </div>
      <div className="mt-2.5 [text-shadow:0_1px_8px_rgba(0,0,0,0.8)] text-2xl font-semibold tracking-tight text-white md:text-[1.7rem]">
        {numeric != null && Number.isFinite(numeric) ? <CountUp value={numeric} format={format} /> : value ?? '—'}
      </div>
      {Number.isFinite(progress) && progress >= 0 && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(progress, 1) * 100}%` }}
            transition={{ duration: 1, delay: delay + 0.2, ease: 'easeOut' }}
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-lime-300"
          />
        </div>
      )}
      {sub && <p className="mt-2 text-xs text-emerald-100/55">{sub}</p>}
    </motion.div>
  );
}
