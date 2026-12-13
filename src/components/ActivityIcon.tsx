import {
  Activity, Bike, Flame, Footprints, Orbit, PersonStanding, Sailboat, TrendingUp, WavesLadder, type LucideIcon,
} from 'lucide-react'
import type { CardioActivity } from '@/db/types'

const ICONS: Record<CardioActivity, LucideIcon> = {
  run: PersonStanding,
  cycle: Bike,
  row: Sailboat,
  walk: Footprints,
  elliptical: Orbit,
  stairs: TrendingUp,
  swim: WavesLadder,
  hiit: Flame,
  other: Activity,
}

export function ActivityIcon({ activity, className }: { activity: CardioActivity; className?: string }) {
  const Icon = ICONS[activity]
  return <Icon className={className} aria-hidden />
}
