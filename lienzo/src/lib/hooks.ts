import { useEffect, useState } from 'react'
import { useApp } from '../store/appStore'

/** Resolves a stored asset to a displayable URL (object URL or asset:// path). */
export function useAssetUrl(key: string | null | undefined) {
  const platform = useApp((s) => s.platform)
  const [url, setUrl] = useState<string | null>(null)
  const [missing, setMissing] = useState(false)
  useEffect(() => {
    let alive = true
    setMissing(false)
    if (!key || !platform) return setUrl(null)
    platform.assets
      .url(key, '')
      .then((u) => {
        if (!alive) return
        setUrl(u)
        setMissing(!u)
      })
      .catch(() => alive && setMissing(true))
    return () => {
      alive = false
    }
  }, [key, platform])
  return { url, missing }
}

export function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}
