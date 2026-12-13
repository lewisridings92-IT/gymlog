// One short message at a time, shown by <Toaster /> (components/Toast.tsx).
// Call showToast from anywhere, optionally with an action such as Undo.

export interface ToastMessage {
  text: string
  action?: { label: string; run: () => void | Promise<void> }
  duration?: number // ms, default 6 seconds
}

let current: (ToastMessage & { id: number }) | null = null
let nextId = 1
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

export function showToast(message: ToastMessage): void {
  clearTimeout(timer)
  current = { ...message, id: nextId++ }
  timer = setTimeout(dismissToast, message.duration ?? 6000)
  emit()
}

export function dismissToast(): void {
  clearTimeout(timer)
  current = null
  emit()
}

export function subscribeToast(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function currentToast() {
  return current
}
