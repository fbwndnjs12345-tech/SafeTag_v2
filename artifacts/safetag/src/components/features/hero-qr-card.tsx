import { motion } from "framer-motion"
import { QrCode } from "lucide-react"
import { SafeTagLogo } from "@/components/ui/safetag-logo"

export function HeroQrCard() {
  return (
    <div className="relative flex h-full w-full items-center justify-center">
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
        <div className="absolute h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
        <div className="absolute h-56 w-56 translate-x-12 translate-y-8 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute h-40 w-40 -translate-x-10 -translate-y-6 rounded-full bg-primary/5 blur-2xl" />
      </div>

      <motion.div
        animate={{ y: [0, -16, 0] }}
        transition={{
          duration: 5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="relative z-10"
      >
        <div className="relative w-[280px] overflow-hidden rounded-[32px] border border-border bg-card shadow-soft-xl sm:w-[320px]">
          <div className="flex items-center gap-2.5 border-b border-border px-5 py-4">
            <SafeTagLogo className="h-8 w-8 rounded-xl bg-background p-1 shadow-sm" />
            <span className="text-sm font-bold">SafeTag</span>
            <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              등록됨
            </span>
          </div>

          <div className="relative flex items-center justify-center bg-muted/30 p-6">
            <div className="relative flex h-52 w-52 items-center justify-center overflow-hidden rounded-2xl bg-white sm:h-56 sm:w-56">
              <img
                src="/safetag-promo-qr.png"
                alt="SafeTag 홍보용 QR 코드"
                className="h-full w-full object-contain p-3"
               loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/>

              <motion.div
                className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-primary to-transparent"
                style={{ boxShadow: "0 0 20px 4px hsl(var(--primary) / 0.4)" }}
                animate={{ top: ["0%", "100%", "0%"] }}
                transition={{
                  duration: 3,
                  repeat: Infinity,
                  ease: "easeInOut",
                  repeatDelay: 1.5,
                }}
              />
            </div>
          </div>

          <div className="space-y-1 border-t border-border px-5 py-4">
            <p className="text-sm font-semibold">MacBook Pro 14인치</p>
            <p className="text-xs text-muted-foreground">전자기기 · Apple · 노트북</p>
          </div>
        </div>

        <motion.div
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
          className="absolute -right-8 -top-6 z-20 flex items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2 shadow-soft-lg"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-success/10">
            <QrCode className="h-3.5 w-3.5 text-success" />
          </div>
          <span className="text-xs font-semibold">QR 스캔됨</span>
        </motion.div>

        <motion.div
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          className="absolute -bottom-4 -left-6 z-20 flex items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2 shadow-soft-lg"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10">
            <SafeTagLogo className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-semibold">안전하게 연결됨</span>
        </motion.div>
      </motion.div>
    </div>
  )
}
