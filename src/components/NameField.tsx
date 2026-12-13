import { useState } from 'react'
import { cn } from '@/lib/utils'

// Text field that saves when you tap away or press Return, and puts the old
// value back on Escape. `onSave` throws with a message if the name is refused;
// the message is shown and the typed text is kept so it can be fixed.
export function NameField({
  value, onSave, label, maxLength, autoFocus, onDone, className,
}: {
  value: string
  onSave: (name: string) => Promise<void>
  label: string
  maxLength?: number
  autoFocus?: boolean
  // Called after a successful save or Escape.
  onDone?: () => void
  className?: string
}) {
  const [text, setText] = useState(value)
  const [error, setError] = useState<string | null>(null)
  // Follow a saved value that changes from outside (or after a save).
  const [shown, setShown] = useState(value)
  if (shown !== value) {
    setShown(value)
    setText(value)
  }

  async function commit() {
    if (text.trim() === value) {
      setText(value)
      setError(null)
      return onDone?.()
    }
    try {
      await onSave(text)
      setError(null)
      onDone?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the name')
    }
  }

  return (
    <div className={className}>
      <label className="block">
        <span className="mb-1 block text-xs text-muted-foreground">{label}</span>
        {/* 16px text stops iPhone Safari zooming in on focus. */}
        <input
          value={text}
          maxLength={maxLength}
          autoFocus={autoFocus}
          enterKeyHint="done"
          aria-invalid={!!error}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') {
              setText(value)
              setError(null)
              onDone?.()
            }
          }}
          className={cn(
            'h-10 w-full rounded-lg border border-border bg-background px-3 text-base focus:border-primary focus:outline-none',
            error && 'border-destructive',
          )}
        />
      </label>
      {error && <p className="mt-1 text-xs text-destructive" role="alert">{error}</p>}
    </div>
  )
}
