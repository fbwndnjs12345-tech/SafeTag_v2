
import { useToast } from "@/hooks/use-toast"
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "@/components/ui/toast"

export function Toaster() {
  const { toasts } = useToast()
  return (
    <ToastProvider duration={1800}>
      {toasts.map(function ({ id, title, description, action, ...props }) {
        return (
          <Toast key={id} {...props} style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", width: "max-content", maxWidth: "calc(100vw - 32px)", minHeight: 36, padding: "10px 18px", borderRadius: "9999px", border: "none", backgroundColor: "rgba(25, 31, 40, 0.92)", color: "#FFFFFF", fontSize: "13.5px", fontWeight: 600, boxShadow: "0 4px 16px rgba(0,0,0,0.18)", whiteSpace: "normal" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && <ToastDescription>{description}</ToastDescription>}
            </div>
            {action}
          </Toast>
        )
      })}
      <ToastViewport style={{ position: "fixed", top: "auto", bottom: "84px", left: "50%", right: "auto", transform: "translateX(-50%)", zIndex: 9999, display: "flex", flexDirection: "column", alignItems: "center", width: "calc(100vw - 32px)", maxWidth: 480, padding: 0, gap: 8 }} />
    </ToastProvider>
  )
}
