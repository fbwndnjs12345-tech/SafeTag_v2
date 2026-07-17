
import { motion } from "framer-motion"
import { QrCode, Tag } from "lucide-react"

export function HeroQrCard() {
  return (
    <div className="relative flex items-center justify-center w-full h-full">
      {/* Blurred background circles */}
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none">
        <div className="absolute w-72 h-72 rounded-full bg-primary/20 blur-3xl" />
        <div className="absolute w-56 h-56 rounded-full bg-primary/10 blur-3xl translate-x-12 translate-y-8" />
        <div className="absolute w-40 h-40 rounded-full bg-primary/5 blur-2xl -translate-x-10 -translate-y-6" />
      </div>

      {/* Floating QR card */}
      <motion.div
        animate={{ y: [0, -16, 0] }}
        transition={{
          duration: 5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="relative z-10"
      >
        <div className="relative w-[280px] sm:w-[320px] rounded-[32px] bg-card border border-border shadow-soft-xl overflow-hidden">
          {/* Card header */}
          <div className="flex items-center gap-2.5 px-5 py-4 border-b border-border">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary">
              <Tag className="h-4 w-4 text-white" />
            </div>
            <span className="text-sm font-bold">SafeTag</span>
            <span className="ml-auto text-[10px] font-medium text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
              등록됨
            </span>
          </div>

          {/* QR code area with scanning beam */}
          <div className="relative p-6 flex items-center justify-center bg-muted/30">
            <div className="relative w-44 h-44 sm:w-48 sm:h-48 rounded-2xl bg-white flex items-center justify-center overflow-hidden">
              {/* Stylized QR pattern */}
              <div className="relative w-full h-full p-3">
                {/* QR corner markers */}
                <div className="absolute top-3 left-3 w-10 h-10 border-[3px] border-foreground rounded-lg">
                  <div className="absolute inset-1.5 bg-foreground rounded-sm" />
                </div>
                <div className="absolute top-3 right-3 w-10 h-10 border-[3px] border-foreground rounded-lg">
                  <div className="absolute inset-1.5 bg-foreground rounded-sm" />
                </div>
                <div className="absolute bottom-3 left-3 w-10 h-10 border-[3px] border-foreground rounded-lg">
                  <div className="absolute inset-1.5 bg-foreground rounded-sm" />
                </div>
                {/* QR data dots pattern */}
                <div className="absolute inset-0 grid grid-cols-8 gap-1 p-3 opacity-80">
                  {Array.from({ length: 64 }).map((_, i) => {
                    const seed = (i * 37 + 13) % 100
                    return (
                      <div
                        key={i}
                        className={`rounded-sm ${
                          seed > 45 ? "bg-foreground" : "bg-transparent"
                        }`}
                      />
                    )
                  })}
                </div>
                {/* Center logo */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-soft">
                  <Tag className="h-6 w-6 text-white" />
                </div>
              </div>

              {/* Scanning beam */}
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

          {/* Card footer */}
          <div className="px-5 py-4 border-t border-border space-y-1">
            <p className="text-sm font-semibold">MacBook Pro 14인치</p>
            <p className="text-xs text-muted-foreground">전자기기 · Apple · 실버</p>
          </div>
        </div>

        {/* Floating mini badges */}
        <motion.div
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
          className="absolute -top-6 -right-8 z-20 flex items-center gap-2 rounded-2xl bg-card border border-border shadow-soft-lg px-3 py-2"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-success/10">
            <QrCode className="h-3.5 w-3.5 text-success" />
          </div>
          <span className="text-xs font-semibold">QR 스캔됨</span>
        </motion.div>

        <motion.div
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          className="absolute -bottom-4 -left-6 z-20 flex items-center gap-2 rounded-2xl bg-card border border-border shadow-soft-lg px-3 py-2"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10">
            <Tag className="h-3.5 w-3.5 text-primary" />
          </div>
          <span className="text-xs font-semibold">안전하게 연결됨</span>
        </motion.div>
      </motion.div>
    </div>
  )
}
