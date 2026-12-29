import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { cropSlug } from '../risk/glutRisk';
import { CROP_NAMES, DISTRICT_NAMES, LANGS, MARKET_NAMES, PROVINCES, SEASON_WORDS, STRINGS } from './strings';

const STORAGE_KEY = 'agridata:lang';
const known = (id) => LANGS.some((l) => l.id === id);

function readLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return known(saved) ? saved : 'en';
  } catch {
    return 'en';
  }
}

const LOCALES = { en: 'en-GB', si: 'si-LK', ta: 'ta-LK' };
/** "2026-12-22" -> "22 Dec" (in the language's own month names); the ISO text if it cannot be formatted. */
function fmtDay(iso, lang) {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso ?? '';
  try {
    return d.toLocaleDateString(LOCALES[lang] ?? 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  } catch {
    return iso;
  }
}

/** Build the translation helpers for one language. Exported so tests can use them without React. */
export function makeI18n(lang) {
  const dict = STRINGS[lang] ?? STRINGS.en;
  const t = (key, vars) => {
    const text = dict[key] ?? STRINGS.en[key] ?? key;
    return vars ? text.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m)) : text;
  };
  return {
    lang,
    t,
    crop: (name) => CROP_NAMES[lang]?.[cropSlug(name)] ?? name,
    district: (name) => DISTRICT_NAMES[lang]?.[name] ?? name,
    province: (name) => PROVINCES[lang]?.[name] ?? name,
    market: (id) => MARKET_NAMES[lang]?.[id] ?? MARKET_NAMES.en[id] ?? id,
    date: (iso) => fmtDay(iso, lang),
    season: (word) => SEASON_WORDS[lang]?.[word] ?? word,
    stage: (name) => (STRINGS[lang]?.[`stage.${name}`] ? t(`stage.${name}`) : name),
  };
}

const Ctx = createContext({ ...makeI18n('en'), setLang() {} });

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(readLang);
  const setLang = useCallback((id) => {
    if (!known(id)) return;
    setLangState(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      /* private mode: the choice just lasts for this visit */
    }
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const value = useMemo(() => ({ ...makeI18n(lang), setLang }), [lang, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
