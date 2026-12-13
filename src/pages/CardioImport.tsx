import { useLiveQuery } from 'dexie-react-hooks'
import { FileUp, Watch } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { ActivityIcon } from '@/components/ActivityIcon'
import { NativeSelect } from '@/components/NativeSelect'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { completedCardio, importWorkouts } from '@/db/cardio'
import type { CardioActivity } from '@/db/types'
import { ACTIVITIES, ACTIVITY_ORDER, formatDistance } from '@/lib/cardio'
import { appleTypeLabel, type ImportedWorkout, isDuplicate, prepareImport } from '@/lib/healthImport'
import { formatClock } from '@/lib/time'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'

// Workouts waiting to be imported, with the user's choices.
interface Row {
  workout: ImportedWorkout
  duplicate: boolean
  selected: boolean
}

// Brings Apple Watch workouts in from Apple Health via the Health app's
// export file. iOS Shortcuts can't read past workouts, so there's no quicker route.
export function CardioImport() {
  const navigate = useNavigate()
  const existing = useLiveQuery(completedCardio, [])
  const [rows, setRows] = useState<Row[] | null>(null)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  function review(workouts: ImportedWorkout[]) {
    const list = prepareImport(workouts).map((w) => {
      const duplicate = isDuplicate(w, existing ?? [])
      return { workout: w, duplicate, selected: !duplicate && !w.strength }
    })
    setRows(list)
    const fresh = list.filter((r) => !r.duplicate).length
    setMessage(list.length
      ? { text: `Found ${list.length} ${list.length === 1 ? 'workout' : 'workouts'}${fresh < list.length ? `, ${list.length - fresh} already in ApexForm` : ''}.` }
      : { text: 'No workouts found in that export.', error: true })
  }

  async function readFile(file: File) {
    setMessage(null)
    setRows(null)
    setProgress(0)
    try {
      const { readHealthExport } = await import('@/lib/healthExportFile')
      review(await readHealthExport(file, setProgress))
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : 'Could not read that file.', error: true })
    } finally {
      setProgress(null)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  async function save() {
    const chosen = rows!.filter((r) => r.selected).map((r) => r.workout)
    const count = await importWorkouts(chosen)
    showToast({ text: `Imported ${count} ${count === 1 ? 'workout' : 'workouts'}`, duration: 3000 })
    navigate('/history', { replace: true })
  }

  if (rows?.length) {
    return <Review rows={rows} setRows={setRows} message={message?.text} onSave={save} onBack={() => setRows(null)} />
  }

  return (
    <>
      <PageHeader title="Import from Apple Watch" subtitle="Bring in the workouts your watch saved to Apple Health. Everything stays on this phone." />

      {message && (
        <p className={cn('mb-4 rounded-lg border px-3 py-2 text-sm', message.error ? 'border-destructive/50 text-destructive' : 'border-border text-muted-foreground')} role="status">
          {message.text}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Watch className="size-4" /> From the Health app</CardTitle>
          <CardDescription>Apple only lets the Health app share workouts as an export file, so it takes a few taps.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>Open the <strong className="text-foreground">Health</strong> app and tap your picture (top right).</li>
            <li>Tap <strong className="text-foreground">Export All Health Data</strong>, then <strong className="text-foreground">Export</strong>. It can take a minute.</li>
            <li>Choose <strong className="text-foreground">Save to Files</strong> and save <em>export.zip</em> somewhere you'll find it, e.g. Downloads.</li>
            <li>Come back here, tap <strong className="text-foreground">Choose export file</strong> and pick it.</li>
          </ol>
          <input
            ref={fileInput}
            type="file"
            accept=".zip,.xml,application/zip,text/xml"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void readFile(f)
            }}
          />
          <Button size="lg" className="w-full" disabled={progress !== null || !existing} onClick={() => fileInput.current?.click()}>
            <FileUp /> {progress === null ? 'Choose export file' : `Reading… ${Math.round(progress * 100)}%`}
          </Button>
          {progress !== null && (
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary transition-[width]" style={{ width: `${progress * 100}%` }} />
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Do it again whenever you want to catch up, e.g. once a week. Workouts already in ApexForm are skipped. The file is read on this
            phone and never uploaded; you can delete it from Files afterwards.
          </p>
        </CardContent>
      </Card>
    </>
  )
}

const SHOWN = 300

function Review({
  rows, setRows, message, onSave, onBack,
}: {
  rows: Row[]
  setRows: (rows: Row[]) => void
  message?: string
  onSave: () => Promise<void>
  onBack: () => void
}) {
  const [saving, setSaving] = useState(false)
  const selected = rows.filter((r) => r.selected).length
  const importable = rows.filter((r) => !r.duplicate)
  const update = (i: number, patch: Partial<Row> | ((r: Row) => Row)) =>
    setRows(rows.map((r, j) => (j === i ? (typeof patch === 'function' ? patch(r) : { ...r, ...patch }) : r)))

  return (
    <>
      <PageHeader title="Choose workouts" subtitle={message} />
      <div className="mb-3 flex gap-2 text-sm">
        <Button variant="outline" size="sm" onClick={() => setRows(rows.map((r) => ({ ...r, selected: !r.duplicate })))}>
          Select all ({importable.length})
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setRows(rows.map((r) => ({ ...r, selected: false })))}>
          Select none
        </Button>
      </div>

      <ul className="space-y-2">
        {rows.slice(0, SHOWN).map((r, i) => {
          const w = r.workout
          return (
            <li key={`${w.start}-${i}`} className={cn('rounded-xl border border-border bg-card px-3 py-2.5', r.duplicate && 'opacity-60')}>
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1 size-5 accent-primary"
                  checked={r.selected}
                  disabled={r.duplicate}
                  onChange={(e) => update(i, { selected: e.target.checked })}
                  aria-label={`Import ${appleTypeLabel(w.appleType)} on ${new Date(w.start).toLocaleDateString('en-GB')}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-medium">
                    <ActivityIcon activity={w.activity} className="size-4 text-muted-foreground" />
                    <span className="truncate">{appleTypeLabel(w.appleType)}</span>
                  </span>
                  <span className="block text-sm text-muted-foreground tabular-nums">
                    {new Date(w.start).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    {' · '}{formatClock(w.duration_sec)}
                    {w.distance_m ? ` · ${formatDistance(w.activity, w.distance_m)}` : ''}
                  </span>
                  {r.duplicate && <span className="block text-xs text-muted-foreground">Already in ApexForm</span>}
                  {!r.duplicate && w.strength && <span className="block text-xs text-muted-foreground">Strength: log these in ApexForm instead. Tick to import as cardio anyway.</span>}
                </span>
              </label>
              {r.selected && (
                <div className="mt-2 flex items-center gap-2 pl-8 text-sm">
                  <span className="text-muted-foreground">Save as</span>
                  <NativeSelect
                    className="flex-1"
                    aria-label="Activity"
                    value={w.activity}
                    onChange={(e) => update(i, (row) => ({ ...row, workout: { ...row.workout, activity: e.target.value as CardioActivity } }))}
                  >
                    {ACTIVITY_ORDER.map((a) => <option key={a} value={a}>{ACTIVITIES[a].label}</option>)}
                  </NativeSelect>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {rows.length > SHOWN && (
        <p className="mt-2 text-sm text-muted-foreground">
          And {rows.length - SHOWN} older workouts, not shown. They're included when you import, unless you tap Select none.
        </p>
      )}

      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] mt-6 space-y-2 bg-background/95 py-3 backdrop-blur">
        <Button
          size="lg"
          className="w-full"
          disabled={!selected || saving}
          onClick={async () => {
            setSaving(true)
            await onSave()
          }}
        >
          Import {selected} {selected === 1 ? 'workout' : 'workouts'}
        </Button>
        <Button variant="ghost" className="w-full" onClick={onBack}>
          Back
        </Button>
      </div>
    </>
  )
}
