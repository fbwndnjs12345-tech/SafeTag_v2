export type AppLanguage = "ko" | "en"

export function resolveStoredLanguage(primary: string | null, legacy: string | null): AppLanguage {
  return (primary ?? legacy) === "en" ? "en" : "ko"
}

export function shouldHoldForLanguageDictionary(language: AppLanguage, dictionaryReady: boolean): boolean {
  return language === "en" && !dictionaryReady
}
