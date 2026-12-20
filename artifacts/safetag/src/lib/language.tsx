import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { supabase } from "@/lib/supabase"
import { resolveStoredLanguage, shouldHoldForLanguageDictionary, type AppLanguage } from "@/lib/language-preload"

const STORAGE_KEY = "safetag_lang"
const LEGACY_STORAGE_KEY = "safetag-language"

let englishDictionaryCache: Record<string, string> | null = null
const initialLanguage = readStoredLanguage()
let englishDictionaryPromise: Promise<Record<string, string>> | null = initialLanguage === "en"
  ? import("./language-en").then(({ englishTranslations }) => { englishDictionaryCache = englishTranslations; return englishTranslations })
  : null

function readStoredLanguage(): AppLanguage {
  try {
    return resolveStoredLanguage(window.localStorage.getItem(STORAGE_KEY), window.localStorage.getItem(LEGACY_STORAGE_KEY))
  } catch {
    return "ko"
  }
}

function persistLanguage(language: AppLanguage) {
  try {
    window.localStorage.setItem(STORAGE_KEY, language)
  } catch {
    // Storage can be unavailable in private browsing or restricted webviews.
  }
}



function translateString(value: string, language: AppLanguage, dictionary: Record<string, string>) {
  if (!value) return value
  if (language === "en") return dictionary[value] ?? value
  const reverse = Object.fromEntries(Object.entries(dictionary).map(([ko, en]) => [en, ko]))
  return reverse[value] ?? value
}

interface LanguageContextValue {
  language: AppLanguage
  setLanguage: (language: AppLanguage) => Promise<void>
  t: (key: string) => string
}

const LanguageContext = createContext<LanguageContextValue>({
  language: "ko",
  setLanguage: async () => undefined,
  t: (key) => key,
})

export function LanguageProvider({ children, syncUserLanguage = true }: { children: ReactNode; syncUserLanguage?: boolean }) {
  const [language, setLanguageState] = useState<AppLanguage>(readStoredLanguage)
  const [englishDictionary, setEnglishDictionary] = useState<Record<string, string>>(englishDictionaryCache ?? {})
  const [authUser, setAuthUser] = useState<{ id: string } | null>(null)

  useEffect(() => {
    if (!syncUserLanguage) { setAuthUser(null); return }
    let mounted = true
    supabase.auth.getUser().then(({ data }) => { if (mounted) setAuthUser(data.user ? { id: data.user.id } : null) }).catch(() => { if (mounted) setAuthUser(null) })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setAuthUser(session?.user ? { id: session.user.id } : null))
    return () => { mounted = false; listener.subscription.unsubscribe() }
  }, [syncUserLanguage])

  useEffect(() => {
    if (language !== "en" || Object.keys(englishDictionary).length > 0) return
    let active = true
    import("./language-en").then(({ englishTranslations }) => {
      if (active) setEnglishDictionary(englishTranslations)
    })
    return () => { active = false }
  }, [language, englishDictionary])

  useEffect(() => {
    if (!authUser) return
    let cancelled = false
    supabase.from("users").select("language").eq("id", authUser.id).maybeSingle().then(({ data }) => {
      if (cancelled) return
      const saved = data?.language === "en" ? "en" : "ko"
      setLanguageState(saved)
      persistLanguage(saved)
    })
    return () => { cancelled = true }
  }, [authUser])

  useEffect(() => {
    persistLanguage(language)
  }, [language])

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    t: (key) => translateString(key, language, englishDictionary),
    setLanguage: async (next) => {
      if (next === "en" && Object.keys(englishDictionary).length === 0) {
        const { englishTranslations } = await import("./language-en")
        setEnglishDictionary(englishTranslations)
      }
      const previous = language
      setLanguageState(next)
      persistLanguage(next)
      if (authUser) {
        const { error } = await supabase.from("users").update({ language: next, updated_at: new Date().toISOString() }).eq("id", authUser.id)
        if (error) {
          setLanguageState(previous)
          persistLanguage(previous)
          throw new Error(error.message)
        }
      }
    },
  }), [language, authUser, englishDictionary])

  if (shouldHoldForLanguageDictionary(language, Object.keys(englishDictionary).length > 0)) {\n    return <div role="status" aria-live="polite" className="grid min-h-[100dvh] place-items-center bg-white p-6 text-sm text-[#475467]">언어 설정을 불러오는 중…</div>\n  }\n\n  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}


export function useLanguage() {
  return useContext(LanguageContext)
}
