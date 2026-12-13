import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

// A button that needs a second tap within a few seconds, for actions that
// replace something (no browser dialogs, which iPhone web apps handle poorly).
export function ConfirmButton({
  confirmLabel, onConfirm, children, ...props
}: Omit<React.ComponentProps<typeof Button>, 'onClick'> & {
  confirmLabel: string
  onConfirm: () => void
}) {
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(t)
  }, [armed])

  return (
    <Button
      {...props}
      variant={armed ? 'destructive' : props.variant}
      onClick={() => {
        if (!armed) return setArmed(true)
        setArmed(false)
        onConfirm()
      }}
    >
      {armed ? confirmLabel : children}
    </Button>
  )
}
