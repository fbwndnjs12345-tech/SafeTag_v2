import { useEffect, useMemo, useState } from 'react'
import { interactiveCopy } from '../content/interactive-copy'
import type { Locale } from '../content/landing-copy'

type DemoItem = 'bag' | 'wallet' | 'keys'

function ItemIcon({ item }: { item: DemoItem }) {
  if (item === 'wallet') return <svg className="st-demo-item-icon" viewBox="0 0 96 96" aria-hidden="true"><rect x="18" y="28" width="60" height="42" rx="9" /><path d="M18 40h60M58 52h20v13H58a6 6 0 0 1 0-13Z" /><circle cx="65" cy="58.5" r="2" /></svg>
  if (item === 'keys') return <svg className="st-demo-item-icon" viewBox="0 0 96 96" aria-hidden="true"><circle cx="34" cy="43" r="15" /><circle cx="34" cy="43" r="5" /><path d="m45 54 31 31M61 70l7-7M69 78l7-7" /></svg>
  return <svg className="st-demo-item-icon" viewBox="0 0 96 96" aria-hidden="true"><path d="M23 75V35c0-7 5-12 12-12h26c7 0 12 5 12 12v40" /><path d="M23 38h50M35 23c0-11 26-11 26 0M31 50h34v25H31z" /></svg>
}

function DemoBag({ item, attached, lost, found }: { item: DemoItem; attached: boolean; lost: boolean; found: boolean }) {
  return <div className={`st-demo-object st-demo-object-${item} ${attached ? 'is-tagged' : ''} ${lost ? 'is-lost' : ''} ${found ? 'is-found' : ''}`}>
    <ItemIcon item={item} />
    <span className="st-demo-surface-glow" aria-hidden="true" />
    {attached && <span className="st-demo-attached-qr"><img src="/assets/safetag-qr.svg" alt=""  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/></span>}
  </div>
}

function DemoPhone({ detected }: { detected: boolean }) {
  return <div className="st-demo-phone" aria-label="SafeTag mock QR scan screen">
    <div className="st-demo-phone-notch" />
    <div className="st-demo-phone-screen">
      <div className="st-demo-phone-top"><span>9:41</span><span>● ᵔ</span></div>
      <div className="st-demo-camera-view">
        <span className="st-demo-corner tl" /><span className="st-demo-corner tr" /><span className="st-demo-corner bl" /><span className="st-demo-corner br" />
        <img src="/assets/safetag-qr.svg" alt=""  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/>
        <span className={`st-demo-scan-line ${detected ? 'is-done' : ''}`} />
      </div>
      <div className="st-demo-phone-result"><i />{detected ? 'SafeTag · QR confirmed' : 'Position the QR'}</div>
    </div>
  </div>
}

export function InteractiveDemo({ locale }: { locale: Locale }) {
  const t = interactiveCopy[locale]
  const [step, setStep] = useState(0)
  const [item, setItem] = useState<DemoItem>('bag')
  const [message, setMessage] = useState<string>(t.message)

  useEffect(() => setMessage(t.message), [locale, t.message])

  useEffect(() => {
    if (step !== 4) return
    const timer = window.setTimeout(() => setStep(5), 1100)
    return () => window.clearTimeout(timer)
  }, [step])

  const complete = step === 8
  const itemName = useMemo(() => t.items[item], [item, t])
  const actionLabel = step === 0
    ? (locale === 'ko' ? 'QR 부착하기' : 'Attach QR')
    : step === 1
      ? (locale === 'ko' ? '분실 상황 보기' : 'Simulate loss')
      : step === 2
        ? (locale === 'ko' ? '발견자 화면 보기' : 'See the finder')
        : step === 3
          ? t.scan
          : step === 4
            ? t.scanning
            : step === 5
              ? (locale === 'ko' ? '발견자 화면 보기' : 'See finder view')
              : step === 6
                ? t.contact
                : t.send

  const goNext = () => setStep((current) => Math.min(8, current + 1))

  return <section className="st-demo" id="interactive-demo" aria-labelledby="st-demo-title">
    <div className="st-demo-shell">
      <div className="st-demo-heading">
        <span className="st-section-label">{t.label}</span>
        <h2 id="st-demo-title">{t.title}</h2>
        <p>{t.lead}</p>
        <span className="st-demo-mock-note">{t.mock}</span>
      </div>

      <div className="st-demo-progress" aria-label={t.label} role="list">
        {t.steps.map((label, index) => <span key={label} className={index <= Math.min(step, 7) ? 'is-active' : ''} role="listitem"><b>0{index + 1}</b>{label}</span>)}
      </div>

      <div className={`st-demo-stage st-demo-step-${step}`}>
        <div className="st-demo-stage-copy">
          <span className="st-demo-step-label">{complete ? 'DONE' : t.step(Math.min(step + 1, 8))}</span>
          {!complete && <h3>{step === 0 ? t.choose : step === 1 ? t.attach : step === 2 ? t.lost : step === 3 ? t.found : step === 4 ? t.scanning : step === 5 ? t.detected : step === 6 ? t.finder : t.messageTitle}</h3>}
          {!complete && step === 3 && <p>{t.foundSub}</p>}
          {complete && <><h3>{t.connected}</h3><p>{t.complete}</p></>}
        </div>

        <div className="st-demo-visual">
          {step === 0 && <div className="st-demo-choice-grid" aria-label={t.choose}>
            {(Object.keys(t.items) as DemoItem[]).map((option) => <button key={option} className={`st-demo-choice ${item === option ? 'is-selected' : ''}`} onClick={() => setItem(option)} aria-pressed={item === option}><ItemIcon item={option} /><span>{t.items[option]}</span></button>)}
          </div>}

          {step >= 1 && step <= 3 && <DemoBag item={item} attached={step >= 1} lost={step === 2} found={step === 3} />}
          {step === 4 && <DemoPhone detected={false} />}
          {step === 5 && <DemoPhone detected />}
          {step === 6 && <div className="st-demo-finder-card"><span className="st-demo-card-kicker">SAFETAG</span><strong>{t.finder}</strong><span className="st-demo-card-item">{itemName} · {locale === 'ko' ? '등록된 물건' : 'registered item'}</span></div>}
          {step === 7 && <div className="st-demo-message-card"><span className="st-demo-card-kicker">{t.messageTitle}</span><textarea value={message} onChange={(event) => setMessage(event.target.value)} aria-label={t.messageTitle} /><span className="st-demo-card-lock">{locale === 'ko' ? '실제 전송 없이 데모 안에서만 처리됩니다.' : 'This stays inside the demo. Nothing is sent.'}</span></div>}
          {complete && <div className="st-demo-complete-graph"><span>{itemName}</span><i>SafeTag</i><span>{locale === 'ko' ? '발견자' : 'Finder'}</span><b>↕</b><em>{locale === 'ko' ? '주인과 연결' : 'Owner connected'}</em></div>}
        </div>

        <div className="st-demo-actions">
          {complete
            ? <><button className="st-button st-button-ghost" onClick={() => { setStep(0); setMessage(t.message) }}>{t.reset}</button><a className="st-button st-button-primary" href="/login">{t.ctaStart}<span>↗</span></a></>
            : <button className="st-button st-button-primary" disabled={step === 4} onClick={goNext}>{actionLabel}<span>→</span></button>}
        </div>
      </div>

      <div className="st-demo-clarity">
        <div><span className="st-section-label">HOW IT WORKS</span><h3>{t.clarification}</h3></div>
        <div className="st-demo-clarity-list">{t.clarity.map(([number, title, body]) => <div key={number}><span>{number}</span><strong>{title}</strong><p>{body}</p></div>)}</div>
      </div>
    </div>
  </section>
}
