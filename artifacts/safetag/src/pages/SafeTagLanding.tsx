import { useEffect } from 'react'
import type { Locale } from '../landing/content/landing-copy'
import LandingV3 from '../landing/components/LandingV3'
import '../landing/landing-v3.css'

export default function SafeTagLanding({ locale, setLocale }: { locale: Locale; setLocale: (next: Locale) => void; reducedMotion: boolean }) {
  useEffect(() => { document.documentElement.style.scrollBehavior = 'smooth'; return () => { document.documentElement.style.scrollBehavior = '' } }, [])
  return <LandingV3 locale={locale} setLocale={setLocale} />
}
