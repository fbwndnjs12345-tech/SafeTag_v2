import { useState } from 'react'
import { copy, type Locale } from '../content/landing-copy'
import { ROUTES } from '../content/story-timeline'
import { SafeTagLogo } from './Visuals'

export function HowItWorks({ locale }: { locale: Locale }) {
  const t = copy[locale]
  const ko = locale === 'ko'
  return <section className="st-section st-how" id="how-it-works">
    <div className="st-section-heading">
      <span>{t.howLabel}</span>
      <h2>{ko ? <>딱 3단계.<br /><em>그게 전부입니다.</em></> : <>Three simple steps.<br /><em>That’s it.</em></>}</h2>
      <p>{ko ? '소유자는 미리 준비하고, 발견자는 QR을 스캔합니다. SafeTag가 두 사람 사이의 연결을 맡습니다.' : 'Owners prepare once. Finders scan once. SafeTag handles the connection.'}</p>
    </div>
    <div className="st-how-visual" aria-hidden="true">
      <div className="st-how-flow"><span className="st-how-node"><b>01</b><strong>{ko ? '등록' : 'REGISTER'}</strong><small>{ko ? '내 물건' : 'YOUR ITEM'}</small></span><i /><span className="st-how-node st-how-node-main"><b>02</b><strong>QR</strong><small>{ko ? '한 번 스캔' : 'ONE SCAN'}</small></span><i /><span className="st-how-node"><b>03</b><strong>{ko ? '연결' : 'CONNECT'}</strong><small>{ko ? '주인에게' : 'TO OWNER'}</small></span></div>
      <div className="st-how-beam" />
    </div>
    <div className="st-step-line">{t.steps.map(([num, title, body], index) => <article key={num}><b>{String(index + 1).padStart(2,'0')}</b><div><h3>{index === 0 ? (ko ? '내 물건을 등록합니다.' : 'Register your item.') : index === 1 ? (ko ? 'QR을 붙여둡니다.' : 'Attach the QR.') : index === 2 ? (ko ? '누군가 발견합니다.' : 'Someone finds it.') : (ko ? '안전하게 연락합니다.' : 'Connect safely.')}</h3><p>{body}</p></div>{index < 3 && <i>→</i>}</article>)}</div>
  </section>
}

export function TrustSection({ locale }: { locale: Locale }) {
  const t = copy[locale]
  return <section className="st-section st-trust"><div><span>{t.trustLabel}</span><h2>{t.trustTitle.split('\n').map((line) => <span key={line}>{line}</span>)}</h2></div><div className="st-trust-list">{t.trust.map(([title, body], index) => <article key={title}><b>0{index + 1}</b><div><h3>{title}</h3><p>{body}</p></div></article>)}</div></section>
}

export function FaqSection({ locale }: { locale: Locale }) {
  const t = copy[locale]
  const [open, setOpen] = useState<number | null>(null)
  return <section className="st-section st-faq" id="faq"><div className="st-section-heading"><span>{t.faqLabel}</span><h2>{t.faqTitle}</h2></div><div className="st-faq-list">{t.faq.map(([question, answer], index) => { const isOpen = open === index; const id = `faq-answer-${index}`; return <article key={question}><button onClick={() => setOpen(isOpen ? null : index)} aria-expanded={isOpen} aria-controls={id}><span>{question}</span><b>{isOpen ? '−' : '+'}</b></button><div id={id} hidden={!isOpen}><p>{answer}</p></div></article> })}</div></section>
}

export function FinalCta({ locale }: { locale: Locale }) {
  const t = copy[locale]
  return <section className="st-final-cta"><div className="st-final-orbit" aria-hidden="true" /><div className="st-final-copy"><span>{t.finalLabel}</span><SafeTagLogo /><h2>{t.finalBody.split('\n').map((line) => <span key={line}>{line}</span>)}</h2><div className="st-cta-row"><a className="st-button st-button-primary" href={ROUTES.login}>{t.finalStart}<span>↗</span></a><a className="st-button st-button-ghost" href={ROUTES.order}>{t.finalOrder}<span>↗</span></a></div></div></section>
}
