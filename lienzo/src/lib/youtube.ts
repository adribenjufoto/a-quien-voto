/** Extracts the 11-char video id from any common YouTube URL form. */
export const parseYouTubeId = (input: string): string | null => {
  const s = input.trim()
  if (/^[\w-]{11}$/.test(s)) return s
  let url: URL
  try {
    url = new URL(s.startsWith('http') ? s : `https://${s}`)
  } catch {
    return null
  }
  const host = url.hostname.replace(/^www\.|^m\./, '')
  if (host === 'youtu.be') return valid(url.pathname.slice(1).split('/')[0])
  if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
    const v = url.searchParams.get('v')
    if (v) return valid(v)
    const m = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/)
    if (m) return m[1]
  }
  return null
}

const valid = (id: string | undefined) => (id && /^[\w-]{11}$/.test(id) ? id : null)

export const youTubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
export const youTubeWatch = (id: string) => `https://www.youtube.com/watch?v=${id}`

/** Optional, best-effort title lookup. Never required: failures resolve to null. */
export const fetchYouTubeTitle = async (id: string): Promise<string | null> => {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 4000)
    const res = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(youTubeWatch(id))}`, { signal: ctrl.signal })
    clearTimeout(t)
    if (!res.ok) return null
    const json = (await res.json()) as { title?: string }
    return json.title ?? null
  } catch {
    return null
  }
}
