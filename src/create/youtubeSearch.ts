// In-app YouTube song search reusing the owner's existing YouTube Data API v3 key (kgx:youtube from Settings).
// Caches recent queries in sessionStorage to protect daily quota (~100 searches/day on the free tier).
import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { youtubeKey } from '../scan/shorts'

export interface YtSearchResult {
  id: string
  title: string
  channel: string
  thumb: string
  durationSec?: number
  durationLabel?: string
  embeddable: boolean
}

const CACHE_PREFIX = 'kg:ytsearch:'

/** Parse ISO-8601 YouTube duration (e.g. "PT3M42S") into total seconds. */
export function parseIsoDuration(iso?: string): number | undefined {
  if (!iso) return undefined
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso)
  if (!m) return undefined
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)
}

export function formatDuration(sec?: number): string {
  if (!sec || sec <= 0) return ''
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

async function getJson<T>(url: string): Promise<T> {
  if (Capacitor.isNativePlatform()) {
    const r = await CapacitorHttp.get({ url })
    if (r.status >= 400) throw new Error(`YouTube HTTP ${r.status}`)
    return (typeof r.data === 'string' ? JSON.parse(r.data) : r.data) as T
  }
  const r = await fetch(url)
  if (!r.ok) throw new Error(`YouTube HTTP ${r.status}`)
  return r.json() as Promise<T>
}

function decodeHtml(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}

export interface SearchResponse {
  results: YtSearchResult[]
  error?: string
  needKey?: boolean
  cached?: boolean
}

/** Search YouTube songs directly inside KGuitar using the saved YouTube Data API v3 key. */
export async function searchYouTubeSongs(rawQuery: string, maxResults = 8): Promise<SearchResponse> {
  const q = rawQuery.trim()
  if (!q) return { results: [] }
  const key = youtubeKey()
  if (!key) {
    return {
      results: [],
      needKey: true,
      error: 'Add your free YouTube Data API key in Settings → You → YouTube key to search right here (or paste any YouTube link directly below).',
    }
  }
  const cacheKey = CACHE_PREFIX + q.toLowerCase()
  try {
    const hit = sessionStorage.getItem(cacheKey)
    if (hit) return { results: JSON.parse(hit) as YtSearchResult[], cached: true }
  } catch { /* sessionStorage unavailable */ }

  try {
    const searchUrl =
      `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=${maxResults}&q=${encodeURIComponent(q)}&key=${encodeURIComponent(key)}`
    const sData = await getJson<{
      items?: { id?: { videoId?: string }; snippet?: { title?: string; channelTitle?: string; thumbnails?: { medium?: { url?: string }; default?: { url?: string } } } }[]
      error?: { message?: string }
    }>(searchUrl)
    if (sData.error?.message) return { results: [], error: sData.error.message }
    let items = (sData.items ?? []).filter(x => x.id?.videoId)
    // Fallback without category filter if music-only search returned empty (e.g. guitar lessons/covers)
    if (!items.length) {
      const broadUrl =
        `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=${maxResults}&q=${encodeURIComponent(q)}&key=${encodeURIComponent(key)}`
      const bData = await getJson<typeof sData>(broadUrl)
      items = (bData.items ?? []).filter(x => x.id?.videoId)
    }
    if (!items.length) return { results: [] }

    // Fetch durations + embeddable flag (1 quota unit)
    const ids = items.map(x => x.id!.videoId!).join(',')
    const detailMap = new Map<string, { sec?: number; embeddable: boolean }>()
    try {
      const vUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,status&id=${encodeURIComponent(ids)}&key=${encodeURIComponent(key)}`
      const vData = await getJson<{
        items?: { id?: string; contentDetails?: { duration?: string }; status?: { embeddable?: boolean } }[]
      }>(vUrl)
      for (const v of vData.items ?? []) {
        if (!v.id) continue
        detailMap.set(v.id, {
          sec: parseIsoDuration(v.contentDetails?.duration),
          embeddable: v.status?.embeddable !== false,
        })
      }
    } catch { /* details are nice-to-have */ }

    const results: YtSearchResult[] = items.map(it => {
      const id = it.id!.videoId!
      const det = detailMap.get(id)
      const sec = det?.sec
      return {
        id,
        title: decodeHtml(it.snippet?.title ?? 'Untitled video'),
        channel: decodeHtml(it.snippet?.channelTitle ?? ''),
        thumb: it.snippet?.thumbnails?.medium?.url ?? it.snippet?.thumbnails?.default?.url ?? `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
        durationSec: sec,
        durationLabel: formatDuration(sec),
        embeddable: det?.embeddable ?? true,
      }
    })
    try { sessionStorage.setItem(cacheKey, JSON.stringify(results)) } catch { /* ignore */ }
    return { results }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { results: [], error: `YouTube search didn't go through (${msg}). You can still paste a YouTube URL directly.` }
  }
}
