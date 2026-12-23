import { useEffect, useState } from 'react';
import { IDLE_SECONDS } from './cameraRig';
import { useI18n } from '../i18n';

// Icons for the view buttons (24x24 paths).
export const CAMERA_MODES = [
  { id: 'top', icon: 'M4 4h16v16H4zM12 4v16M4 12h16' },
  { id: 'tilt', icon: 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM12 12l8-4.5M12 12v9M12 12L4 7.5' },
  { id: 'orbit', icon: 'M21 12a9 9 0 11-3-6.7M21 4v5h-5' },
];

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
    <path d={d} />
  </svg>
);

const item = 'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors hover:bg-white/10';

/**
 * The map's camera menu: a hamburger button in the top-right corner that opens the view buttons, the screen-saver
 * switch and "play a show now". Rendered as two siblings (the button and, while open, a click-away layer), so it must
 * sit directly inside the map's positioned container. `shifted` moves it left to clear the district panel.
 */
export default function CameraMenu({ mode, idleShow, onMode, onIdleShow, onPlayShow, shifted = false, defaultOpen = false }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const pick = (fn) => () => {
    fn();
    setOpen(false);
  };

  return (
    <>
      {open && <button type="button" aria-label={t('set.close')} onClick={() => setOpen(false)} className="absolute inset-0 z-10 cursor-default" />}
      <div className={`absolute top-3 z-20 transition-[right] duration-300 ${shifted ? 'right-3 md:right-[23.5rem]' : 'right-3'}`}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={t('cam.label')}
          title={t('cam.label')}
          className={`grid h-9 w-9 place-items-center rounded-full border backdrop-blur-md transition-colors ${open ? 'border-emerald-300/40 bg-emerald-400/25 text-white' : 'border-white/10 bg-black/40 text-emerald-50/80 hover:text-white'}`}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-4 w-4" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>

        {open && (
          <div role="menu" aria-label={t('cam.label')} className="absolute right-0 mt-2 w-60 rounded-2xl border border-white/10 bg-[#07120e]/95 p-1.5 shadow-2xl backdrop-blur-md">
            <p className="px-2.5 pb-1 pt-1.5 text-[10px] font-medium uppercase tracking-wide text-emerald-100/50">{t('cam.label')}</p>
            {CAMERA_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="menuitemradio"
                aria-checked={mode === m.id}
                onClick={pick(() => onMode(m.id))}
                className={`${item} ${mode === m.id ? 'bg-emerald-400/20 text-white' : 'text-emerald-50/80'}`}
              >
                <Icon d={m.icon} />
                {t(`cam.${m.id}`)}
              </button>
            ))}

            <div className="my-1.5 h-px bg-white/10" />

            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={idleShow}
              onClick={() => onIdleShow()}
              title={t('cam.idle', { s: IDLE_SECONDS })}
              className={`${item} justify-between text-emerald-50/80`}
            >
              <span>{t('cam.saver')}</span>
              <span aria-hidden="true" className={`relative h-4 w-7 shrink-0 rounded-full transition-colors ${idleShow ? 'bg-emerald-400/70' : 'bg-white/15'}`}>
                <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${idleShow ? 'left-3.5' : 'left-0.5'}`} />
              </span>
            </button>
            <button type="button" role="menuitem" onClick={pick(onPlayShow)} className={`${item} text-emerald-50/80`}>
              <span aria-hidden="true" className="w-3.5 shrink-0 text-center text-[10px]">▶</span>
              {t('cam.playNow')}
            </button>
            <p className="px-2.5 pb-1.5 pt-1 text-[10px] leading-snug text-emerald-100/40">{t('cam.idle', { s: IDLE_SECONDS })}</p>
          </div>
        )}
      </div>
    </>
  );
}
