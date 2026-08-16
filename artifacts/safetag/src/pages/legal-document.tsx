import { Link } from "wouter"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

type LegalSection = {
  id: string
  title: string
  content: string[]
}

export type LegalDocument = {
  title: string
  description: string
  version: string
  effectiveDate: string
  updatedDate: string
  sections: LegalSection[]
}

function InlineText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={index}>{part.slice(2, -2)}</strong>
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return <code key={index} className="rounded bg-muted px-1.5 py-0.5 text-[0.9em]">{part.slice(1, -1)}</code>
        }
        return <span key={index}>{part}</span>
      })}
    </>
  )
}

export function LegalDocumentPage({ document }: { document: LegalDocument }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/90 backdrop-blur-xl">
        <div className="container mx-auto flex h-16 items-center px-4 md:px-6 max-w-6xl">
          <Link href="/landing" className="flex items-center gap-2.5">
            <SafeTagLogo className="h-9 w-9 rounded-2xl bg-background p-1 shadow-sm" />
            <span className="text-xl font-bold tracking-tight">SafeTag</span>
          </Link>
        </div>
      </header>

      <main className="container mx-auto max-w-5xl px-4 py-12 md:px-6 md:py-16">
        <div className="space-y-10">
          <section className="space-y-5">
            <div className="space-y-3">
              <p className="text-sm font-semibold text-primary">SafeTag</p>
              <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{document.title}</h1>
              <p className="max-w-2xl text-base leading-7 text-muted-foreground">{document.description}</p>
            </div>
            <div className="grid gap-3 rounded-3xl border border-border bg-card p-5 shadow-soft sm:grid-cols-3">
              <div><p className="text-xs text-muted-foreground">버전</p><p className="mt-1 font-semibold">{document.version}</p></div>
              <div><p className="text-xs text-muted-foreground">시행일</p><p className="mt-1 font-semibold">{document.effectiveDate}</p></div>
              <div><p className="text-xs text-muted-foreground">최종 업데이트</p><p className="mt-1 font-semibold">{document.updatedDate}</p></div>
            </div>
          </section>

          <nav aria-label="목차" className="rounded-3xl border border-border bg-muted/40 p-5 md:p-6">
            <h2 className="mb-4 text-lg font-bold">목차</h2>
            <ol className="grid gap-x-8 gap-y-2 text-sm text-muted-foreground md:grid-cols-2">
              {document.sections.map((section, index) => (
                <li key={section.id}>
                  <a href={`#${section.id}`} className="transition-colors hover:text-foreground">{index + 1}. {section.title}</a>
                </li>
              ))}
            </ol>
          </nav>

          <article className="legal-content min-w-0 rounded-3xl border border-border bg-card p-6 shadow-soft md:p-10">
            {document.sections.map((section, sectionIndex) => (
              <section id={section.id} key={section.id} className="scroll-mt-8 [&+section]:mt-12">
                <h2 className="text-xl font-bold tracking-tight md:text-2xl">{section.title}</h2>
                <div className="mt-5 space-y-4 text-[0.9375rem] leading-7 text-foreground/90 md:text-base">
                  {section.content.map((line, index) => {
                    if (line === "") return <div key={index} className="h-1" />
                    if (line.startsWith("- ")) return <li key={index} className="ml-5 list-disc pl-1"><InlineText text={line.slice(2)} /></li>
                    if (/^\d+\. /.test(line)) return <li key={index} className="ml-5 list-decimal pl-1"><InlineText text={line.replace(/^\d+\. /, "")} /></li>
                    if (line.startsWith("|")) return <p key={index} className="overflow-x-auto whitespace-pre-wrap rounded-xl bg-muted/50 p-3 text-sm font-mono">{line}</p>
                    return <p key={index}><InlineText text={line} /></p>
                  })}
                </div>
              </section>
            ))}
          </article>
        </div>
      </main>

      <footer className="border-t border-border/60 py-10">
        <div className="container mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 md:flex-row md:px-6">
          <div className="flex items-center gap-2.5">
            <SafeTagLogo className="h-8 w-8 rounded-xl bg-background p-1 shadow-sm" />
            <span className="text-base font-bold">SafeTag</span>
          </div>
          <p className="text-center text-sm text-muted-foreground">© 2026 SafeTag. 소중한 물건을 안전하게 지켜드립니다.</p>
          <div className="flex items-center gap-5 text-sm text-muted-foreground">
            <Link href="/privacy" className="transition-colors hover:text-foreground">개인정보 처리방침</Link>
            <Link href="/terms" className="transition-colors hover:text-foreground">이용약관</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

export function section(id: string, title: string, content: string[]): LegalSection {
  return { id, title, content }
}
