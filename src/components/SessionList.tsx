import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { sessionStats } from '@/db/sessions'
import type { WorkoutLog } from '@/db/types'
import { compactKg } from '@/lib/stats'

// Finished sessions, newest first. Used on Home and in History.
export function SessionList({ logs, limit }: { logs: WorkoutLog[]; limit?: number }) {
  const sorted = [...logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit)
  if (!sorted.length) {
    return <p className="text-sm text-muted-foreground">No sessions yet. Finished workouts appear here.</p>
  }
  return (
    <ul className="space-y-2">
      {sorted.map((l) => {
        const s = sessionStats(l)
        return (
          <li key={l.id}>
            <Link to={`/history/${l.id}`} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
              <span className="flex-1">
                <span className="block font-medium">{l.day_name}</span>
                <span className="block text-sm text-muted-foreground tabular-nums">
                  {new Date(l.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
                  {' · '}{l.duration_min} min · {s.completedSets} sets · {compactKg(s.volume)} kg
                </span>
              </span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
