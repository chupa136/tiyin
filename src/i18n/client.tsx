"use client";

import { createContext, use, type ReactNode } from "react";
import { dictionaries, type Dictionary } from "./index";
import { DEFAULT_LANG, type Lang } from "./langs";

const LangContext = createContext<Lang>(DEFAULT_LANG);

/** Язык страницы для клиентских компонентов. Ставится в корневом макете. */
export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangContext value={lang}>{children}</LangContext>;
}

export function useLang(): Lang {
  return use(LangContext);
}

export function useT(): Dictionary {
  return dictionaries[use(LangContext)];
}
