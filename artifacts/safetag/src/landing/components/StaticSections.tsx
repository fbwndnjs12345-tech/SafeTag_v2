import { useState } from 'react'
import { copy, type Locale } from '../content/landing-copy'
import { ROUTES } from '../content/story-timeline'
import { SafeTagLogo } from './Visuals'

export function HowItWorks({ locale }: { locale: Locale }) {
  const t = copy[locale]
  return <section className="st-section st-how" id="how-it-works"><div className="st-section-heading"><span className="st-section-label">{t.howLabel}</span><h2>{t.howTitle.split('\n').map((line) => <span key={line}>{line}</span>)}</h2><p>{t.howLead}</p></div><div className="st-step-line">{t.steps.map(([num, title, body], index) => <div className="st-step" key={num}><span className="st-step-num">{num}</span><div><h3>{title}</h3><p>{body}</p></div>{index < 3 && <span className="st-step-arrow">→</span>}</div>)}</div></section>
}

export function TrustSection({ locale }: { locale: Locale }) {
  const t = copy[locale]
  return <section className="st-section st-trust"><div className="st-trust-intro"><span className="st-section-label">{t.trustLabel}</span><h2>{t.trustTitle.split('\n').map((line) => <span key={line}>{line}</span>)}</h2></div><div className="st-trust-list">{t.trust.map(([title, body], index) => <div className="st-trust-item" key={title}><span>0{index + 1}</span><div><h3>{title}</h3><p>{body}</p></div></div>)}</div></section>
}

export function FaqSection({ locale }: { locale: Locale }) {
  const t = copy[locale]
  const [open, setOpen] = useState<number | null>(null)
  return <section className="st-section st-faq" id="faq"><div className="st-section-heading"><span className="st-section-label">{t.faqLabel}</span><h2>{t.faqTitle}</h2></div><div className="st-faq-list">{t.faq.map(([question, answer], index) => { const isOpen = open === index; const id = `faq-answer-${index}`; return <div className={`st-faq-item ${isOpen ? 'is-open' : ''}`} key={question}><button onClick={() => setOpen(isOpen ? null : index)} aria-expanded={isOpen} aria-controls={id}><span>{question}</span><b>{isOpen ? '−' : '+'}</b></button><div id={id} className="st-faq-answer" hidden={!isOpen}><p>{answer}</p></div></div> })}</div></section>
}

export function FinalCta({ locale }: { locale: Locale }) {
  const t = copy[locale]
  return <section className="st-final-cta"><div className="st-final-orbit" aria-hidden="true" /><div className="st-final-copy"><span className="st-section-label">{t.finalLabel}</span><SafeTagLogo /><h2>{t.finalBody.split('\n').map((line) => <span key={line}>{line}</span>)}</h2><div className="st-cta-row"><a className="st-button st-button-primary" href={ROUTES.login}>{t.finalStart}<span>↗</span></a><a className="st-button st-button-ghost" href={ROUTES.order}>{t.finalOrder}<span>↗</span></a></div></div></section>
}
