import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import ko from "./ko";
import en from "./en";

// 다국어 처리(i18n).
// - 화면 문구는 i18n/ko.js, i18n/en.js의 납작한 키-값 사전에 모아 둔다.
// - 선택한 언어는 localStorage에 저장하고, <html lang>과 API 요청의
//   Accept-Language 헤더에도 같이 반영한다(백엔드 messages_*.properties와 짝).
const DICTS = { ko, en };
const STORAGE_KEY = "grasplab.lang";
const DEFAULT_LANG = "ko";

export const LANGS = [
  { code: "ko", label: "한국어", short: "KO" },
  { code: "en", label: "English", short: "EN" },
];

function detectLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && DICTS[saved]) return saved;
  } catch {
    // 사생활 보호 모드 등에서 localStorage가 막혀 있으면 기본값을 쓴다.
  }
  const fromBrowser = typeof navigator !== "undefined" ? navigator.language || "" : "";
  return fromBrowser.toLowerCase().startsWith("en") ? "en" : DEFAULT_LANG;
}

// React 밖(api/client.js의 fetch 래퍼)에서도 현재 언어를 알아야 해서 모듈 변수로 둔다.
let currentLang = detectLang();
export function getLang() {
  return currentLang;
}

/** 키가 없으면 한국어 사전 → 키 자체로 단계적으로 대체한다(화면이 비어 보이지 않게). */
export function translate(lang, key, vars) {
  const dict = DICTS[lang] || DICTS[DEFAULT_LANG];
  let text = dict[key];
  if (text === undefined) text = DICTS[DEFAULT_LANG][key];
  if (text === undefined) return key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.split(`{${name}}`).join(String(value));
    }
  }
  return text;
}

const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLang] = useState(currentLang);

  useEffect(() => {
    currentLang = lang;
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // 저장 실패는 무시 — 이번 세션에서만 언어가 유지된다.
    }
  }, [lang]);

  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n은 I18nProvider 안에서만 사용할 수 있습니다.");
  return ctx;
}
