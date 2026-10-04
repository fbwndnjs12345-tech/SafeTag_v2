import { SafeTagLoadingAnimation } from "@/components/ui/safetag-loading-animation"

export default function LoadingPreviewPage() {
  return (
    <main className="min-h-screen bg-background px-6 py-16 text-foreground">
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center">
        <div className="text-center">
          <p className="text-sm font-semibold tracking-[0.16em] text-primary">SAFETAG</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">로딩 애니메이션 미리보기</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
            실제 서비스의 로딩 상태와 동일한 SafeTag 전용 드로잉 애니메이션입니다.
            등록부터 스캔, 발견까지의 흐름이 반복됩니다.
          </p>
        </div>

        <section className="mt-12 grid w-full gap-5 md:grid-cols-3">
          <PreviewCard title="Compact" description="버튼·작은 영역">
            <SafeTagLoadingAnimation size="sm" label="SafeTag를 준비하는 중" />
          </PreviewCard>
          <PreviewCard title="Default" description="일반 콘텐츠 영역">
            <SafeTagLoadingAnimation size="md" label="SafeTag를 준비하는 중" />
          </PreviewCard>
          <PreviewCard title="Large" description="페이지 전체 로딩">
            <SafeTagLoadingAnimation size="lg" label="SafeTag를 준비하는 중" />
          </PreviewCard>
        </section>

        <section className="mt-5 flex min-h-[420px] w-full items-center justify-center overflow-hidden rounded-3xl border border-border bg-muted/20">
          <SafeTagLoadingAnimation
            variant="inline"
            size="lg"
            label="SafeTag를 준비하는 중"
          />
        </section>

        <p className="mt-8 text-center text-xs text-muted-foreground">
          애니메이션은 약 5초 주기로 자연스럽게 반복됩니다.
        </p>
      </div>
    </main>
  )
}

function PreviewCard({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-[240px] flex-col rounded-3xl border border-border bg-card p-6 shadow-sm">
      <div>
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
      <div className="flex flex-1 items-center justify-center">
        {children}
      </div>
    </div>
  )
}
