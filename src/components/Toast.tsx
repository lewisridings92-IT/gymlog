import { X } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { currentToast, dismissToast, subscribeToast } from '@/lib/toast'
import { cn } from '@/lib/utils'

// Shows the message from showToast (lib/toast.ts) near the bottom of the screen.
export function Toaster({ className }: { className?: string }) {
  const toast = useSyncExternalStore(subscribeToast, currentToast)
  if (!toast) return null
  return (
    // Only the message itself takes taps; the page around it stays usable.
    <div className={cn('pointer-events-none', className)} role="status" aria-live="polite">
      <div className="pointer-events-auto mx-auto flex max-w-lg items-center gap-2 rounded-xl border border-border bg-popover px-4 py-2.5 text-sm shadow-lg">
        <span className="flex-1">{toast.text}</span>
        {toast.action && (
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              dismissToast()
              await toast.action!.run()
            }}
          >
            {toast.action.label}
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" aria-label="Dismiss" onClick={dismissToast}>
          <X />
        </Button>
      </div>
    </div>
  )
}
