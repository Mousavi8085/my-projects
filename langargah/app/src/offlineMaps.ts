// Offline sea maps: each region is a PMTiles archive split into fixed-size chunks hosted as static files.
// Chunks are stored in IndexedDB (works on iPhone and Android) and read back by byte range, so the app never
// has to hold or re-assemble the whole file. Downloads resume from the first missing chunk.
import { PMTiles, type RangeResponse, type Source } from "pmtiles"

export const MAPS_BASE: string = (import.meta.env.VITE_MAPS_URL as string | undefined) || "https://langargah-maps.pages.dev"

export type Region = {
  id: string
  name: { fa: string; en: string; ar: string }
  bbox: [number, number, number, number]
  bytes: number
  chunkSize: number
  chunks: string[]
  version: string
}
export type Manifest = { version: string; regions: Region[] }

const DB = "anchorage-maps"
const db = () =>
  new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => {
      r.result.createObjectStore("chunks")
      r.result.createObjectStore("meta")
    }
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
const req = <T>(r: IDBRequest<T>) => new Promise<T>((res, rej) => ((r.onsuccess = () => res(r.result)), (r.onerror = () => rej(r.error))))
async function store(name: "chunks" | "meta", mode: IDBTransactionMode = "readonly") {
  return (await db()).transaction(name, mode).objectStore(name)
}

export async function fetchManifest(): Promise<Manifest> {
  const r = await fetch(`${MAPS_BASE}/manifest.json`, { cache: "no-cache" })
  if (!r.ok) throw new Error("manifest " + r.status)
  return r.json()
}

/** Regions fully downloaded on this device (with the version that was saved). */
export async function savedRegions(): Promise<Region[]> {
  try {
    const s = await store("meta")
    return ((await req(s.getAll())) as Region[]) ?? []
  } catch {
    return []
  }
}

const key = (r: Region, i: number) => `${r.id}@${r.version}/${i}`

async function haveChunk(r: Region, i: number) {
  const s = await store("chunks")
  return (await req(s.count(key(r, i)))) > 0
}

export async function downloadRegion(r: Region, onProgress: (done: number, total: number) => void, signal?: AbortSignal) {
  try {
    await navigator.storage?.persist?.()
  } catch {
    /* not supported */
  }
  let done = 0
  for (let i = 0; i < r.chunks.length; i++) {
    if (signal?.aborted) throw new DOMException("aborted", "AbortError")
    if (await haveChunk(r, i)) {
      done += chunkLen(r, i)
      onProgress(done, r.bytes)
      continue
    }
    let blob: Blob | null = null
    for (let attempt = 0; attempt < 4 && !blob; attempt++) {
      try {
        const res = await fetch(`${MAPS_BASE}/${r.chunks[i]}`, { signal })
        if (!res.ok) throw new Error(String(res.status))
        blob = await res.blob()
      } catch (e) {
        if (signal?.aborted) throw e
        await new Promise((ok) => setTimeout(ok, 1500 * (attempt + 1)))
      }
    }
    if (!blob) throw new Error("download failed")
    const s = await store("chunks", "readwrite")
    await req(s.put(blob, key(r, i)))
    done += blob.size
    onProgress(done, r.bytes)
  }
  const m = await store("meta", "readwrite")
  await req(m.put(r, r.id))
}

export async function deleteRegion(r: Region) {
  const s = await store("chunks", "readwrite")
  await req(s.delete(IDBKeyRange.bound(`${r.id}@`, `${r.id}@￿`)))
  const m = await store("meta", "readwrite")
  await req(m.delete(r.id))
}

const chunkLen = (r: Region, i: number) => (i < r.chunks.length - 1 ? r.chunkSize : r.bytes - r.chunkSize * (r.chunks.length - 1))

/** PMTiles source that reads byte ranges out of the stored chunks. */
class ChunkSource implements Source {
  private cache = new Map<number, Blob>()
  constructor(private r: Region) {}
  getKey() {
    return `offline:${this.r.id}@${this.r.version}`
  }
  private async chunk(i: number): Promise<Blob> {
    const c = this.cache.get(i)
    if (c) return c
    const s = await store("chunks")
    const b = (await req(s.get(key(this.r, i)))) as Blob | undefined
    if (!b) throw new Error("missing chunk " + i)
    this.cache.set(i, b)
    return b
  }
  async getBytes(offset: number, length: number): Promise<RangeResponse> {
    const cs = this.r.chunkSize
    const end = Math.min(offset + length, this.r.bytes)
    const parts: Blob[] = []
    for (let i = Math.floor(offset / cs); i * cs < end; i++) {
      const b = await this.chunk(i)
      const from = Math.max(0, offset - i * cs)
      const to = Math.min(b.size, end - i * cs)
      parts.push(b.slice(from, to))
    }
    return { data: await new Blob(parts).arrayBuffer() }
  }
}

export const openRegion = (r: Region) => new PMTiles(new ChunkSource(r))
