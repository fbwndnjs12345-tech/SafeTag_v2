import type { ReactNode } from "react"
import { Link } from "wouter"

type Translator = (key: string) => string

export function FinderLanguageToggle({ language, onChange }: { language: "ko" | "en"; onChange: (language: "ko" | "en") => void }) {
  return <div className="flex h-11 items-center rounded-lg border border-[#D0D5DD] p-0.5" aria-label="Language">
    <button type="button" onClick={() => onChange("ko")} aria-pressed={language === "ko"} className={`min-h-10 rounded-md px-2 text-xs font-semibold ${language === "ko" ? "bg-[#EAF2FF] text-[#174EA6]" : "text-[#344054]"}`}>한국어</button>
    <button type="button" onClick={() => onChange("en")} aria-pressed={language === "en"} className={`min-h-10 rounded-md px-2 text-xs font-semibold ${language === "en" ? "bg-[#EAF2FF] text-[#174EA6]" : "text-[#344054]"}`}>English</button>
  </div>
}

export function FinderActionChip({ children, onClick, disabled = false }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return <button type="button" onClick={onClick} disabled={disabled} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-[#1769E8] px-4 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#1457C5] active:bg-[#1457C5] disabled:bg-[#D0D5DD] disabled:text-[#344054] disabled:opacity-100">{children}</button>
}

export function FinderStatusCard({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <section className="rounded-2xl border border-[#D0D5DD] bg-white p-5" aria-live="polite">
    <h2 className="text-[18px] font-bold leading-7 text-[#191F28]">{title}</h2>
    {description && <p className="mt-2 text-[14px] leading-6 text-[#475467]">{description}</p>}
    {children && <div className="mt-4">{children}</div>}
  </section>
}

export function FinderFooter({ t, trustCopy = true, trustText }: { t: Translator; trustCopy?: boolean; trustText?: string }) {
  return <footer className="mt-1 border-t border-[#EAECF0] pt-2 text-center text-[12px] leading-5 text-[#475467]">
    {trustCopy && <p>{trustText ?? t("위치는 주인에게만 전달돼요")}</p>}
    <nav aria-label={t("관련 안내")} className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1">
      <Link href="/privacy" className="min-h-8 underline underline-offset-2">{t("개인정보처리방침")}</Link>
      <Link href="/terms" className="min-h-8 underline underline-offset-2">{t("이용약관")}</Link>
      <Link href="/support" className="min-h-8 underline underline-offset-2">{t("신고하기")}</Link>
    </nav>
  </footer>
}
