import { useEffect, useState } from 'react'
import { copy, type Locale } from '../content/landing-copy'
import { ROUTES } from '../content/story-timeline'
import { SafeTagLogo } from './Visuals'

export function Header({ locale, setLocale }: { locale: Locale; setLocale: (next: Locale) => void }) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const t = copy[locale]
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <header className={`st-header ${scrolled ? 'is-scrolled' : ''}`}>
      <a className="st-header-logo" href="#top" aria-label="SafeTag home"><SafeTagLogo compact /></a>
      <nav className="st-nav" aria-label="Primary navigation">
        <a href="#how-it-works">{t.nav.how}</a><a href="#faq">{t.nav.faq}</a><a href={ROUTES.help}>{t.nav.help}</a>
      </nav>
      <div className="st-header-actions">
        <div className="st-locale" aria-label="Language">
          <button className={locale === 'ko' ? 'is-active' : ''} onClick={() => setLocale('ko')} aria-pressed={locale === 'ko'}>KO</button>
          <button className={locale === 'en' ? 'is-active' : ''} onClick={() => setLocale('en')} aria-pressed={locale === 'en'}>EN</button>
        </div>
        <a href={ROUTES.login} className="st-header-cta">{t.nav.start}<span>↗</span></a>
        <button className="st-menu-button" onClick={() => setOpen(!open)} aria-label={open ? (locale === 'ko' ? '메뉴 닫기' : 'Close menu') : (locale === 'ko' ? '메뉴 열기' : 'Open menu')} aria-expanded={open} aria-controls="st-mobile-menu"><span /><span /></button>
      </div>
      <div id="st-mobile-menu" className={`st-mobile-menu ${open ? 'is-open' : ''}`} aria-hidden={!open}>
        <a tabIndex={open ? 0 : -1} href="#how-it-works" onClick={() => setOpen(false)}>{t.nav.how}</a>
        <a tabIndex={open ? 0 : -1} href="#faq" onClick={() => setOpen(false)}>{t.nav.faq}</a>
        <a tabIndex={open ? 0 : -1} href={ROUTES.help} onClick={() => setOpen(false)}>{t.nav.help}</a>
        <a tabIndex={open ? 0 : -1} className="st-mobile-start" href={ROUTES.login}>{t.nav.start} ↗</a>
      </div>
    </header>
  )
}

export function Footer({ locale }: { locale: Locale }) {
  const t = copy[locale]
  return <footer className="st-footer">
    <div className="st-footer-top"><div><SafeTagLogo /><p>{t.footerTag}</p></div><div className="st-footer-links"><div><span>{t.footerService}</span><a href={ROUTES.help}>{locale === 'ko' ? '도움말 및 지원' : 'Help & support'}</a><a href={ROUTES.contact}>{locale === 'ko' ? '신고하기' : 'Report'}</a></div><div><span>{t.footerLegal}</span><a href={ROUTES.privacy}>{locale === 'ko' ? '개인정보처리방침' : 'Privacy policy'}</a><a href={ROUTES.terms}>{locale === 'ko' ? '이용약관' : 'Terms'}</a></div></div></div>
    <div className="st-footer-bottom"><span>{t.copyright}</span><span>SEOUL / WORLDWIDE</span></div>
  </footer>
}
