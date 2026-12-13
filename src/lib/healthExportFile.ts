import { Unzip, UnzipInflate } from 'fflate'
import { type ImportedWorkout, WorkoutScanner } from './healthImport'

// Reads workouts from the Health app's export: the zip it shares (export.zip)
// or the export.xml inside it. The file is read and unzipped in chunks, so a
// large export doesn't have to fit in memory. Nothing leaves the device.
export async function readHealthExport(file: Blob & { name?: string }, onProgress?: (fraction: number) => void): Promise<ImportedWorkout[]> {
  const scanner = new WorkoutScanner()
  const decoder = new TextDecoder()
  const isXml = file.name?.toLowerCase().endsWith('.xml') || (await file.slice(0, 5).text()) === '<?xml'

  if (isXml) {
    await readChunks(file, (chunk, done) => scanner.push(decoder.decode(chunk, { stream: !done })), onProgress)
    return scanner.workouts
  }

  let found = false
  let finished!: () => void
  let failed!: (e: Error) => void
  const xmlDone = new Promise<void>((resolve, reject) => {
    finished = resolve
    failed = reject
  })
  const unzip = new Unzip()
  unzip.register(UnzipInflate)
  unzip.onfile = (entry) => {
    // apple_health_export/export.xml. Skip the clinical-records file and route files.
    if (found || !/\.xml$/i.test(entry.name) || /cda|workout-routes/i.test(entry.name)) return
    found = true
    entry.ondata = (err, chunk, final) => {
      if (err) return failed(new Error('The export file is damaged. Export it again from the Health app.'))
      scanner.push(decoder.decode(chunk, { stream: !final }))
      if (final) finished()
    }
    entry.start()
  }
  try {
    await readChunks(file, (chunk, done) => unzip.push(chunk, done), onProgress)
  } catch {
    throw new Error("This doesn't look like an Apple Health export. Choose the export.zip file from the Health app.")
  }
  if (!found) throw new Error("This doesn't look like an Apple Health export. Choose the export.zip file from the Health app.")
  await xmlDone
  return scanner.workouts
}

async function readChunks(file: Blob, onChunk: (chunk: Uint8Array, done: boolean) => void, onProgress?: (fraction: number) => void) {
  const reader = file.stream().getReader()
  let read = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) {
      onChunk(new Uint8Array(0), true)
      break
    }
    read += value.byteLength
    onChunk(value, false)
    onProgress?.(file.size ? read / file.size : 0)
  }
  onProgress?.(1)
}
