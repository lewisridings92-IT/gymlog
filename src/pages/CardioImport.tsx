import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, ClipboardPaste, FileUp, Watch } from 'lucide-react'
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
import { type ImportedWorkout, isDuplicate, parseShortcutJson, prepareImport } from '@/lib/healthImport'
import { formatClock } from '@/lib/time'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'

// Workouts waiting to be imported, with the user's choices.
interface Row {
  workout: ImportedWorkout
  duplicate: boolean
  selected: boolean
}

// Brings Apple Watch workouts in from Apple Health: pasted from the iOS
// Shortcut, or read from the Health app's export file.
export function CardioImport() {
  const navigate = useNavigate()
  const existing = useLiveQuery(completedCardio, [])
  const [rows, setRows] = useState<Row[] | null>(null)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [pasting, setPasting] = useState(false)
  const [pasted, setPasted] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  function review(workouts: ImportedWorkout[], skipped = 0) {
    const list = prepareImport(workouts).map((w) => {
      const duplicate = isDuplicate(w, existing ?? [])
      return { workout: w, duplicate, selected: !duplicate && !w.strength }
    })
    setRows(list)
    const parts = [`Found ${list.length} ${list.length === 1 ? 'workout' : 'workouts'}.`]
    if (skipped) parts.push(`${skipped} couldn't be read.`)
    setMessage(list.length ? { text: parts.join(' ') } : { text: 'No workouts found.', error: true })
  }

  function readPasted(text: string) {
    const result = parseShortcutJson(text)
    if ('error' in result) return setMessage({ text: result.error, error: true })
    review(result.workouts, result.skipped)
  }

  async function pasteFromClipboard() {
    setMessage(null)
    try {
      readPasted(await navigator.clipboard.readText())
    } catch {
      // Clipboard access refused or unsupported: let the user paste by hand.
      setPasting(true)
      setMessage({ text: 'Your browser blocked reading the clipboard. Paste into the box below instead.' })
    }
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
      <PageHeader title="Import from Apple Watch" subtitle="Bring in workouts from Apple Health. Everything stays on this phone." />

      {message && (
        <p className={cn('mb-4 rounded-lg border px-3 py-2 text-sm', message.error ? 'border-destructive/50 text-destructive' : 'border-border text-muted-foreground')} role="status">
          {message.text}
        </p>
      )}

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Watch className="size-4" /> Recent workouts</CardTitle>
            <CardDescription>
              Run the <strong>Send workouts to ApexForm</strong> Shortcut, come back here, then tap Paste.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button size="lg" className="w-full" disabled={!existing} onClick={pasteFromClipboard}>
              <ClipboardPaste /> Paste workouts
            </Button>
            {pasting && (
              <>
                <textarea
                  value={pasted}
                  onChange={(e) => setPasted(e.target.value)}
                  rows={4}
                  aria-label="Workouts from the Shortcut"
                  placeholder="Touch and hold here, then tap Paste"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-base placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
                />
                <Button variant="outline" className="w-full" disabled={!pasted.trim()} onClick={() => readPasted(pasted)}>
                  Read workouts
                </Button>
              </>
            )}
            {!pasting && (
              <button type="button" className="text-sm text-muted-foreground underline-offset-2 hover:underline" onClick={() => setPasting(true)}>
                Paste by hand instead
              </button>
            )}
            <ShortcutSetup />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><FileUp className="size-4" /> Your workout history</CardTitle>
            <CardDescription>
              For everything you've recorded so far. In the <strong>Health</strong> app, tap your picture (top right), then{' '}
              <strong>Export All Health Data</strong> and save the file to Files. Then choose it here.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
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
            <Button variant="outline" size="lg" className="w-full" disabled={progress !== null || !existing} onClick={() => fileInput.current?.click()}>
              <FileUp /> {progress === null ? 'Choose export file' : `Reading… ${Math.round(progress * 100)}%`}
            </Button>
            {progress !== null && (
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-primary transition-[width]" style={{ width: `${progress * 100}%` }} />
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              The export can be large if you've had your watch a long time, and exporting and reading it can take a minute or two.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

// One-off instructions for building the Shortcut in Apple's Shortcuts app.
function ShortcutSetup() {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-lg border border-border">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-medium">
        Set up the Shortcut (once)
        <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <ol className="list-decimal space-y-2 border-t border-border px-3 py-3 pl-8 text-sm text-muted-foreground">
          <li>Open the <strong className="text-foreground">Shortcuts</strong> app, tap <strong className="text-foreground">+</strong> and name it <em>Send workouts to ApexForm</em>.</li>
          <li>
            Add <strong className="text-foreground">Find Health Samples</strong>. Set the type to <strong className="text-foreground">Workouts</strong>, add the
            filter <em>Start Date is in the last 7 days</em>, and sort by Start Date, latest first.
          </li>
          <li>Add <strong className="text-foreground">Repeat with Each</strong> (it repeats over the Health Samples).</li>
          <li>
            Inside the repeat, add a <strong className="text-foreground">Text</strong> action containing:
            <code className="mt-1 block rounded bg-muted px-2 py-1.5 text-xs break-all text-foreground">
              {'{"type":"Type","start":"Start Date","duration_min":"Duration","distance":"Distance","calories":"Energy"},'}
            </code>
            Replace each capitalised word with the <em>Repeat Item</em> variable: tap it and choose that detail (Type, Start Date and so on). For Start
            Date, set the date format to <strong className="text-foreground">ISO 8601</strong>. If Distance or Energy isn't offered, delete that part.
          </li>
          <li>After <em>End Repeat</em>, add <strong className="text-foreground">Copy to Clipboard</strong> with <em>Repeat Results</em>.</li>
          <li>Optional: add <strong className="text-foreground">Show Notification</strong> saying "Workouts copied. Open ApexForm and tap Paste."</li>
          <li>Run it, open ApexForm from your home screen, and tap <strong className="text-foreground">Paste workouts</strong>. Workouts already in ApexForm are skipped, so it's fine to run it every few days.</li>
        </ol>
      )}
    </div>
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
                  aria-label={`Import ${w.appleType} on ${new Date(w.start).toLocaleDateString('en-GB')}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-medium">
                    <ActivityIcon activity={w.activity} className="size-4 text-muted-foreground" />
                    <span className="truncate">{w.appleType.replace(/^HKWorkoutActivityType/, '').replace(/([a-z])([A-Z])/g, '$1 $2')}</span>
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
