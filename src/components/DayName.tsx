import { Pencil } from 'lucide-react'
import { NameField } from '@/components/NameField'
import { Button } from '@/components/ui/button'
import { showToast } from '@/lib/toast'
import { countSessionsNamed, renamePlanDay, renameSessions } from '@/db/plans'
import { MAX_DAY_NAME } from '@/lib/planNames'
import { cn } from '@/lib/utils'

// The pencil shown beside a day name on Home and the Plan tab.
export function RenameDayButton({ name, onClick, className }: { name: string; onClick: () => void; className?: string }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Rename ${name}`}
      className={cn('shrink-0 text-muted-foreground', className)}
      onClick={onClick}
    >
      <Pencil />
    </Button>
  )
}

// Replaces a day's name while it is being renamed. Saves on Return or tapping
// away; Escape cancels.
export function DayNameField({
  planId, index, name, onDone, className,
}: {
  planId: number
  index: number
  name: string
  onDone: () => void
  className?: string
}) {
  return (
    <NameField
      className={className}
      label="Day name"
      value={name}
      maxLength={MAX_DAY_NAME}
      autoFocus
      onSave={async (next) => {
        await renamePlanDay(planId, index, next)
        await offerToRenameSessions(name, next.trim())
      }}
      onDone={onDone}
    />
  )
}

// Past sessions keep the name they were logged under. Offer to rename them so
// History stays tidy and Next up keeps track of where you are.
async function offerToRenameSessions(from: string, to: string): Promise<void> {
  const count = await countSessionsNamed(from)
  if (!count) return
  showToast({
    text: `Rename ${count} past ${count === 1 ? 'session' : 'sessions'} from "${from}" too?`,
    duration: 10_000,
    action: {
      label: 'Rename',
      run: async () => {
        await renameSessions(from, to)
        showToast({ text: 'Past sessions renamed', duration: 3000 })
      },
    },
  })
}
