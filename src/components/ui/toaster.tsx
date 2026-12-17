import { useToast } from "./use-toast"
import { X, Info, CircleAlert } from "lucide-react"
import { cn } from "../../lib/utils"

export function Toaster() {
  const { toasts, dismiss } = useToast()

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.variant === "destructive" ? "alert" : "status"}
          className={cn(
            "rounded border-l-4 border-primary bg-card p-4 shadow-lg animate-in slide-in-from-bottom-5 fade-in-0",
            t.variant === "destructive" && "border-destructive",
          )}
        >
          <div className="flex items-start justify-between gap-2">
            {t.variant === "destructive" ? <CircleAlert className="size-5 text-destructive" /> : <Info className="size-5 text-primary" />}
            <div className="min-w-0 flex-1 wrap-anywhere">
              <p className={cn(
                "text-sm font-semibold",
                t.variant === "destructive" && "text-destructive",
              )}>
                {t.title}
              </p>
              {t.description && (
                <p className="text-sm text-muted-foreground mt-1">{t.description}</p>
              )}
            </div>
            <button
              aria-label="Fechar notificação" onClick={() => dismiss(t.id)}
              className="shrink-0 rounded-sm opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
