import { useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * Dialog rendered into <body> (so the glass panels' backdrop-filter cannot trap it). A bottom sheet on phones,
 * a centred card from `sm` up. Escape or a tap on the backdrop closes it.
 */
export default function Modal({ open, onClose, title, closeLabel = 'Close', wide = false, size, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label={closeLabel} onClick={onClose} className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm" />
      <div
        className={`relative flex max-h-[88vh] w-full flex-col rounded-t-3xl glass !bg-[#07120e]/75 p-4 sm:rounded-3xl ${size === 'xl' ? 'sm:max-w-4xl' : wide ? 'sm:max-w-lg' : 'sm:max-w-md'}`}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-white">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-emerald-50/70 transition hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
