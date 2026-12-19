import type { Seg } from './transcript'

// Saved calls, kept in this browser's IndexedDB. The call is written while it
// is still going, so a closed tab or a Safari reload doesn't lose it.

export interface SavedAnswer {
  id: string
  kind: 'auto' | 'manual'
  label?: string
  question: string
  answer: string
  model?: string
}

export interface Meeting {
  id: string
  startedAt: number
  updatedAt: number
  segs: Seg[]
  me: string[]
  opening?: string // the opening prompt
  answers: SavedAnswer[] // newest first, like the screen
}

const STORE = 'meetings'
let dbPromise: Promise<IDBDatabase> | null = null

function db(): Promise<IDBDatabase> {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('meeting-copilot', 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }).catch((err) => {
    dbPromise = null // allow a retry
    throw err
  })
  return dbPromise
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db()
  return new Promise((resolve, reject) => {
    const tx = d.transaction(STORE, mode)
    const req = fn(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(req.result)
    tx.onerror = tx.onabort = () => reject(tx.error ?? req.error)
  })
}

export const deleteMeeting = (id: string) => run('readwrite', (s) => s.delete(id))

/** All saved calls, most recent first. */
export async function listMeetings(): Promise<Meeting[]> {
  const all = await run<Meeting[]>('readonly', (s) => s.getAll())
  return all.sort((a, b) => b.updatedAt - a.updatedAt)
}

const SETTLE_MS = 2000 // wait this long after a change
const MIN_GAP_MS = 5000 // and never write more often than this

/** Writes the current call shortly after it changes. */
export function createJournal(snapshot: () => Meeting | null, onError: (err: unknown) => void) {
  let timer: number | undefined
  let dirty = false
  let lastWrite = 0

  async function flush() {
    window.clearTimeout(timer)
    timer = undefined
    if (!dirty) return
    dirty = false
    const m = snapshot() // taken before any await, so it is this call's data
    if (!m) return
    lastWrite = Date.now()
    try {
      await run('readwrite', (s) => s.put(m))
    } catch (err) {
      dirty = true
      onError(err)
    }
  }

  return {
    changed() {
      dirty = true
      if (timer !== undefined) return
      const now = Date.now()
      timer = window.setTimeout(flush, Math.max(SETTLE_MS, lastWrite + MIN_GAP_MS - now))
    },
    flush,
    /** Forget unsaved changes (the call is being deleted). */
    discard() {
      window.clearTimeout(timer)
      timer = undefined
      dirty = false
    },
  }
}
