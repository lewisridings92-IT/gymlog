import { useLiveQuery } from 'dexie-react-hooks'
import { Pause, Play, Square, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { ActivityIcon } from '@/components/ActivityIcon'
import { CardioForm } from '@/components/CardioForm'
import { ConfirmButton } from '@/components/ConfirmButton'
import { Button } from '@/components/ui/button'
import { deleteCardio, finishCardio, getCardioInProgress, setCardioPaused } from '@/db/cardio'
import type { CardioSession } from '@/db/types'
import { useNow } from '@/hooks/useNow'
import { ACTIVITIES, elapsedSec, intervalPhase, intervalsTotalSec } from '@/lib/cardio'
import { formatClock } from '@/lib/time'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'

// The running cardio timer. Time comes from the saved start time, so it stays
// right if the phone locks or the app is closed and reopened.
export function CardioLive() {
  const navigate = useNavigate()
  const session = useLiveQuery(getCardioInProgress, [])
  const [finishing, setFinishing] = useState<number | null>(null) // seconds on the clock at Finish
  // Set while saving or discarding, so the page doesn't redirect to /cardio
  // when the running session disappears just before it navigates away.
  const [leaving, setLeaving] = useState(false)

  if (session === undefined || leaving) return null
  if (session === null) return <Navigate to="/cardio" replace />

  const label = ACTIVITIES[session.activity].label

  if (finishing !== null) {
    return (
      <>
        <header className="mb-4">
          <h1 className="text-2xl font-semibold tracking-tight">{label} finished</h1>
          <p className="text-sm text-muted-foreground">Check the time and add any details. Everything apart from the time is optional.</p>
        </header>
        <CardioForm
          activity={session.activity}
          initialDurationSec={finishing}
          submitLabel="Save session"
          onSubmit={async ({ duration_sec, ...details }) => {
            // Validate before hiding the page, so a bad time shows its message.
            if (duration_sec <= 0) throw new Error('Enter how long the session lasted')
            setLeaving(true)
            await finishCardio(session, details, duration_sec)
            showToast({ text: `${label} saved`, duration: 3000 })
            navigate(`/cardio/${session.id}`, { replace: true })
          }}
          onCancel={() => setFinishing(null)}
        />
      </>
    )
  }

  return (
    <Running
      session={session}
      onFinish={setFinishing}
      onDiscard={async () => {
        setLeaving(true)
        await deleteCardio(session.id!)
        navigate('/', { replace: true })
      }}
    />
  )
}

function Running({
  session, onFinish, onDiscard,
}: {
  session: CardioSession
  onFinish: (seconds: number) => void
  onDiscard: () => void
}) {
  const now = useNow(250)
  const timer = session.timer!
  const paused = !!timer.paused_at
  const elapsed = elapsedSec(timer, now)
  const iv = session.intervals
  const phase = iv ? intervalPhase(iv, elapsed) : null
  const beep = useBeep()
  useWakeLock(!paused)

  // A beep whenever work and rest switch, and a longer one at the end.
  const key = phase ? `${phase.phase}-${phase.round}` : ''
  const lastKey = useRef(key)
  useEffect(() => {
    if (!phase || key === lastKey.current) return
    lastKey.current = key
    beep.play(phase.phase === 'done' ? 3 : phase.phase === 'work' ? 2 : 1)
  }, [key, phase, beep])

  const total = iv ? intervalsTotalSec(iv) : 0

  return (
    <div className="flex min-h-[70dvh] flex-col">
      <header className="mb-6 flex items-center gap-2">
        <ActivityIcon activity={session.activity} className="size-5 text-muted-foreground" />
        <h1 className="flex-1 text-xl font-semibold tracking-tight">
          {ACTIVITIES[session.activity].label}
          {session.finisher_for && <span className="font-normal text-muted-foreground"> · after {session.finisher_for}</span>}
        </h1>
        {iv && (
          <Button variant="ghost" size="icon-sm" aria-label={beep.enabled ? 'Turn beeps off' : 'Turn beeps on'} onClick={beep.toggle}>
            {beep.enabled ? <Volume2 /> : <VolumeX />}
          </Button>
        )}
      </header>

      <div className="flex flex-1 flex-col items-center justify-center text-center" role="timer" aria-live="off">
        {phase && phase.phase !== 'done' ? (
          <>
            <p className={cn('text-lg font-semibold uppercase tracking-wide', phase.phase === 'work' ? 'text-primary' : 'text-muted-foreground')}>
              {phase.phase === 'work' ? 'Work' : 'Rest'} · round {phase.round} of {iv!.rounds}
            </p>
            <p className="text-7xl font-semibold tabular-nums">{formatClock(Math.ceil(phase.remaining))}</p>
            <p className="mt-2 text-sm text-muted-foreground tabular-nums">
              {formatClock(elapsed)} of {formatClock(total)}
            </p>
          </>
        ) : (
          <>
            {phase?.phase === 'done' && <p className="text-lg font-semibold text-primary uppercase">Intervals done</p>}
            <p className="text-7xl font-semibold tabular-nums">{formatClock(elapsed)}</p>
          </>
        )}
        {paused && <p className="mt-3 text-sm font-medium text-muted-foreground">Paused</p>}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2">
        <Button size="lg" variant="outline" onClick={() => setCardioPaused(session, !paused)}>
          {paused ? <Play /> : <Pause />}
          {paused ? 'Resume' : 'Pause'}
        </Button>
        <Button size="lg" onClick={() => onFinish(Math.round(iv ? Math.min(elapsed, total) : elapsed))}>
          <Square /> Finish
        </Button>
      </div>
      <ConfirmButton variant="ghost" className="mt-2 w-full text-muted-foreground" confirmLabel="Tap again to discard" onConfirm={onDiscard}>
        Discard
      </ConfirmButton>
    </div>
  )
}

// Short beeps from the Web Audio API. Browsers only allow sound after a tap,
// so the first tap anywhere on the page (or the speaker button) unlocks it.
function useBeep() {
  const ctx = useRef<AudioContext | null>(null)
  const [enabled, setEnabled] = useState(true)

  useEffect(() => {
    // Older iPhones only have the prefixed name; some browsers have neither.
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const unlock = () => {
      ctx.current ??= new AudioCtx()
      void ctx.current.resume()
    }
    window.addEventListener('pointerdown', unlock)
    return () => window.removeEventListener('pointerdown', unlock)
  }, [])

  function play(count: number) {
    const ac = ctx.current
    if (!enabled || !ac || ac.state !== 'running') return
    for (let i = 0; i < count; i++) {
      const osc = ac.createOscillator()
      const gain = ac.createGain()
      osc.frequency.value = 880
      gain.gain.value = 0.15
      osc.connect(gain).connect(ac.destination)
      const at = ac.currentTime + i * 0.25
      osc.start(at)
      osc.stop(at + 0.15)
    }
  }

  return { enabled, play, toggle: () => setEnabled((e) => !e) }
}

// Keeps the screen on while the timer runs, where the browser supports it.
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let released = false
    navigator.wakeLock.request('screen').then((l) => {
      if (released) void l.release()
      else lock = l
    }).catch(() => {})
    return () => {
      released = true
      void lock?.release()
    }
  }, [active])
}
