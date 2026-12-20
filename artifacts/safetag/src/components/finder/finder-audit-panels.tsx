import type { ReactNode } from "react"

export function FinderReadOnlyAudit({ title, children, growthHref }: { title: string; children: ReactNode; growthHref: string }) {
  return <section className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-8 text-center" aria-live="polite">
    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECFDF3] text-[#067647]" aria-hidden="true">✓</div>
    <h2 className="text-[21px] font-bold leading-8 text-[#191F28]">{title}</h2>
    {children}
    <a href={growthHref} className="mt-2 inline-flex min-h-12 items-center justify-center rounded-xl bg-[#1769E8] px-5 text-[14px] font-bold text-white">나도 내 소지품 지키기</a>
  </section>
}

export function FinderReportCompletion() {
  return <section className="self-stretch rounded-2xl border border-[#D0D5DD] bg-[#F8FAFC] p-3" aria-label="제보 완료 안내">
    <p className="text-[15px] font-bold text-[#191F28]">도와주셔서 고맙습니다. 제보가 전달됐어요.</p>
  </section>
}
