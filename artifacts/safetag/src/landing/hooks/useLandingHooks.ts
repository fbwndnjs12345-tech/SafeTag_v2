import { useEffect, useState } from 'react'
import type { Locale } from '../content/landing-copy'

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(media.matches)
    onChange(); media.addEventListener?.('change', onChange)
    return () => media.removeEventListener?.('change', onChange)
  }, [])
  return reduced
}

export function useLandingLocale(): [Locale, (next: Locale) => void] {
  const [locale, setLocale] = useState<Locale>(() => {
    try { return window.localStorage.getItem('safetag-locale') === 'en' ? 'en' : 'ko' } catch { return 'ko' }
  })
  const update = (next: Locale) => { setLocale(next); try { window.localStorage.setItem('safetag-locale', next) } catch {} }
  useEffect(() => { document.documentElement.lang = locale }, [locale])
  return [locale, update]
}
