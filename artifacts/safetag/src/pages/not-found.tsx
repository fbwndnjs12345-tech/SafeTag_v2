import { ArrowLeft, Home, Mail } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-white px-5 py-16 text-slate-900">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(37,99,235,0.08),transparent_38%)]" />
      <div className="relative z-10 w-full max-w-xl text-center">
        <a href="/landing" className="mb-12 inline-flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
          <img src="/safetag-logo.png" alt="" className="h-9 w-9 rounded-xl object-contain" />
          <span>SafeTag</span>
        </a>

        <div className="mb-7 select-none text-[clamp(96px,20vw,180px)] font-black leading-none tracking-[-0.09em] text-blue-600/10">
          404
        </div>

        <section className="-mt-16 rounded-[28px] border border-slate-200 bg-white/95 px-6 py-9 shadow-[0_24px_70px_rgba(15,23,42,0.08)] backdrop-blur sm:px-10">
          <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.2em] text-blue-600">Page not found</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">찾으시는 페이지가 없습니다.</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500 sm:text-base">
            주소가 변경되었거나 존재하지 않는 페이지입니다.<br />
            SafeTag 홈으로 돌아가 다시 시작해 주세요.
          </p>

          <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <a href="/landing" className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-blue-600 px-6 text-sm font-bold text-white shadow-[0_10px_24px_rgba(37,99,235,0.18)] transition hover:-translate-y-0.5 hover:bg-blue-700 sm:w-auto">
              <Home className="h-4 w-4" />
              홈으로 가기
            </a>
            <a href="mailto:support@safetag.kr" className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-6 text-sm font-bold text-slate-700 transition hover:border-blue-200 hover:text-blue-600 sm:w-auto">
              <Mail className="h-4 w-4" />
              문의하기
            </a>
          </div>

          <p className="mt-7 border-t border-slate-100 pt-5 text-xs text-slate-400">
            문의: <a href="mailto:support@safetag.kr" className="font-medium text-slate-500 hover:text-blue-600">support@safetag.kr</a>
          </p>
        </section>

        <a href="/landing" className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-blue-600">
          <ArrowLeft className="h-3.5 w-3.5" />
          SafeTag 홈으로 돌아가기
        </a>
      </div>
    </main>
  );
}
