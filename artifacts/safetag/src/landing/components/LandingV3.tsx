import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../content/landing-copy'
import { ROUTES } from '../content/story-timeline'

function QR({ className = '' }: { className?: string }) {
  return <div className={`v4-qr ${className}`}><img src="/assets/safetag-qr.svg" alt="" /></div>
}

function Header({ locale, setLocale }: { locale: Locale; setLocale: (next: Locale) => void }) {
  const ko = locale === 'ko'
  return <header className="v4-header">
    <a className="v4-brand" href="#top"><span>Safe</span>Tag<sup>®</sup></a>
    <nav>
      <a href="#story">{ko ? '어떻게 작동하나요' : 'How it works'}</a>
      <a href="#demo">{ko ? '미리 보기' : 'Preview'}</a>
      <a href="#faq">FAQ</a>
    </nav>
    <div className="v4-header-actions">
      <div className="v4-lang"><button className={ko ? 'on' : ''} onClick={() => setLocale('ko')}>KR</button><button className={!ko ? 'on' : ''} onClick={() => setLocale('en')}>EN</button></div>
      <a href={ROUTES.login} className="v4-header-button">{ko ? '시작하기' : 'Get started'} <span>↗</span></a>
    </div>
  </header>
}

function Hero({ locale }: { locale: Locale }) {
  const ko = locale === 'ko'
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !window.matchMedia('(pointer:fine)').matches) return
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      el.style.setProperty('--x', String(((e.clientX - r.left) / r.width - .5) * 2))
      el.style.setProperty('--y', String(((e.clientY - r.top) / r.height - .5) * 2))
    }
    const reset = () => { el.style.setProperty('--x', '0'); el.style.setProperty('--y', '0') }
    el.addEventListener('pointermove', move, { passive: true })
    el.addEventListener('pointerleave', reset)
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', reset) }
  }, [])
  return <section className="v4-hero" ref={ref}>
    <div className="v4-hero-topline"><span>01 / SAFE TAG</span><span>{ko ? '잃어버린 물건을 다시 연결' : 'A connection for lost things'}</span></div>
    <div className="v4-hero-copy">
      <p className="v4-kicker">{ko ? '잃어버린 물건을 위한 QR 연결' : 'THE SMALLEST SAFETY NET FOR YOUR THINGS'}</p>
      <h1>{ko ? <>잃어버린 물건,<br /><i>다시 찾을 수 있게.</i></> : <>Lost things<br /><i>can come back.</i></>}</h1>
      <p className="v4-hero-desc">{ko ? '물건에 SafeTag를 붙여두세요. 누군가 발견하면 QR을 스캔해 바로 연락할 수 있습니다. 발견자는 앱을 설치할 필요가 없고, 내 연락처도 QR에 직접 공개되지 않습니다.' : 'SafeTag connects a finder and an owner with one QR. No app for the finder, and no need to expose your private contact details.'}</p>
      <div className="v4-hero-actions"><a className="v4-primary" href={ROUTES.login}>{ko ? '무료로 시작하기' : 'Start for free'} <b>↗</b></a><a className="v4-text-button" href="#story">{ko ? '어떻게 찾는지 보기' : 'See how it works'} <b>↓</b></a></div>
    </div>
    <div className="v4-product" aria-label={ko ? 'SafeTag QR 태그 미리보기' : 'SafeTag QR tag preview'}>
      <div className="v4-product-shadow" />
      <div className="v4-tag">
        <div className="v4-tag-brand">SAFETAG</div>
        <QR />
        <div className="v4-tag-line"><strong>{ko ? 'SCAN TO RETURN' : 'SCAN TO RETURN'}</strong><span>SAFE · SIMPLE · PRIVATE</span></div>
        <div className="v4-tag-hole" />
      </div>
      <div className="v4-sticker-note note-a"><span>01</span>{ko ? '가방에 붙이기' : 'Stick it on.'}</div>
      <div className="v4-sticker-note note-b"><span>02</span>{ko ? '등록하기' : 'Register once.'}</div>
      <div className="v4-sticker-note note-c"><span>03</span>{ko ? '필요할 때 연락' : 'Reconnect later.'}</div>
    </div>
    <div className="v4-hero-footer"><span>아래로 내려서 사용 방법 보기</span><span className="v4-arrow">↓</span><span>{ko ? '서울 · 2026' : 'SEOUL · 2026'}</span></div>
  </section>
}

function Story({ locale }: { locale: Locale }) {
  const ko = locale === 'ko'
  const [active, setActive] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = ref.current
    if (!root) return
    let raf = 0
    let last = -1
    const tick = () => {
      const r = root.getBoundingClientRect()
      const p = Math.max(0, Math.min(.999, -r.top / Math.max(1, r.height - innerHeight)))
      const next = Math.min(3, Math.floor(p * 4))
      root.style.setProperty('--progress', String(p))
      if (next !== last) { last = next; setActive(next) }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  const data = [
    { number: '01', title: ko ? '물건에 붙여요.' : 'Stick it on.', body: ko ? '가방, 지갑, 노트북. QR 하나를 붙이고 물건을 등록합니다.' : 'Bag, wallet, laptop. Add one QR and register your item.', visual: <div className="v4-story-object"><QR /></div> },
    { number: '02', title: ko ? '잃어버려도 괜찮아요.' : 'Then life happens.', body: ko ? '물건이 사라져도 등록된 연결은 그대로 남아 있습니다.' : 'Even when the item disappears, the connection stays.', visual: <div className="v4-story-lost"><span>ITEM LOST</span><i /><i /><i /></div> },
    { number: '03', title: ko ? '발견자가 스캔해요.' : 'A finder scans.', body: ko ? '앱을 설치할 필요 없이 휴대폰 카메라로 QR을 스캔합니다.' : 'No app download. Just scan the QR with a phone camera.', visual: <div className="v4-story-phone"><div><QR /><span /></div></div> },
    { number: '04', title: ko ? '다시 연결돼요.' : 'You reconnect.', body: ko ? 'SafeTag가 필요한 연락만 연결해 줍니다. 개인정보는 QR에 드러나지 않습니다.' : 'SafeTag handles the contact flow without putting private details on the QR.', visual: <div className="v4-story-connect"><span>FINDER</span><b>↔</b><span>OWNER</span></div> },
  ]
  return <section className="v4-story" id="story" ref={ref}>
    <div className="v4-story-sticky">
      <div className="v4-section-index"><span>02</span><b>{ko ? 'THE RETURN' : 'THE RETURN'}</b></div>
      <div className="v4-story-track"><span /><span /><span /><span /></div>
      {data.map((item, i) => <article className={active === i ? 'active' : ''} key={item.number}>
        <div className="v4-story-visual">{item.visual}</div>
        <div className="v4-story-copy"><small>{item.number} / 04</small><h2>{item.title}</h2><p>{item.body}</p></div>
      </article>)}
      <div className="v4-story-caption">{ko ? '아래로 내려가면서 SafeTag가 작동하는 과정을 확인하세요.' : 'Scroll through the journey.'}</div>
    </div>
  </section>
}

function Demo({ locale }: { locale: Locale }) {
  const ko = locale === 'ko'
  const [step, setStep] = useState(0)
  const titles = ko ? ['내 물건 등록', 'QR 붙이기', '분실', '발견', '연결'] : ['Register', 'Tag it', 'Lost', 'Found', 'Reconnect']
  const descriptions = ko ? [
    '물건 하나를 등록하고 이름을 정합니다.',
    'SafeTag QR을 물건에 붙입니다.',
    '물건을 잃어버려도 등록 정보는 남습니다.',
    '발견자가 QR을 스캔하면 연결 화면이 열립니다.',
    '주인과 발견자가 안전하게 연락할 수 있습니다.',
  ] : [
    'Register an item and give it a name.',
    'Attach a SafeTag QR to the item.',
    'The item can be lost. The connection remains.',
    'A finder scans the QR and sees the connection page.',
    'Finder and owner can safely get in touch.',
  ]
  return <section className="v4-demo" id="demo">
    <div className="v4-demo-heading"><span>03 / SEE IT</span><h2>{ko ? <>복잡하게 설명하지 않을게요.<br /><i>실제로 어떻게 쓰는지 보여드릴게요.</i></> : <>See the flow.<br /><i>It takes five steps.</i></>}</h2></div>
    <div className="v4-demo-card">
      <div className="v4-demo-tabs">{titles.map((t, i) => <button key={t} className={i === step ? 'active' : ''} onClick={() => setStep(i)}><small>0{i + 1}</small>{t}</button>)}</div>
      <div className="v4-demo-main">
        <div className="v4-demo-copy"><span>SAFETAG / {String(step + 1).padStart(2, '0')}</span><h3>{titles[step]}</h3><p>{descriptions[step]}</p></div>
        <div className={`v4-demo-visual demo-${step}`}>
          <div className="v4-demo-item"><div /><QR /></div>
          {step === 3 && <div className="v4-demo-phone"><QR /></div>}
          {step === 4 && <div className="v4-demo-link"><span>FINDER</span><b>↔</b><span>OWNER</span></div>}
        </div>
      </div>
    </div>
  </section>
}

function Principles({ locale }: { locale: Locale }) {
  const ko = locale === 'ko'
  const cards = ko ? [
    ['01', '발견자는 앱을 설치하지 않습니다.', '스마트폰 카메라로 QR을 스캔하면 웹에서 바로 시작합니다.'],
    ['02', '연락처는 직접 공개하지 않습니다.', 'SafeTag를 통해 필요한 연락만 주고받도록 설계했습니다.'],
    ['03', '복잡한 장치가 필요하지 않습니다.', '서비스와 작은 QR 태그 하나로 시작할 수 있습니다.'],
  ] : [
    ['01', 'No app for the finder.', 'Scan with a camera and continue on the web.'],
    ['02', 'Private contact by design.', 'SafeTag handles the contact flow without exposing details.'],
    ['03', 'Nothing complicated.', 'One service and one small QR tag are enough.'],
  ]
  return <section className="v4-principles"><div className="v4-principles-heading"><span>04 / WHY</span><h2>{ko ? <>필요한 것만 남겼습니다.<br /><i>간단해야 실제로 쓰니까요.</i></> : <>Keep it small.<br /><i>Keep what matters.</i></>}</h2></div><div className="v4-principles-grid">{cards.map(([n, t, b]) => <article key={n}><small>{n}</small><h3>{t}</h3><p>{b}</p></article>)}</div></section>
}

function FAQ({ locale }: { locale: Locale }) {
  const ko = locale === 'ko'
  const items = ko ? [
    ['개인정보가 QR에 노출되나요?', '아니요. QR 자체에 전화번호나 이메일을 적는 방식이 아닙니다.'],
    ['발견자가 앱을 설치해야 하나요?', '아니요. 휴대폰 카메라로 QR을 스캔해 웹에서 진행합니다.'],
    ['어떤 물건에 사용할 수 있나요?', '가방, 지갑, 노트북, 우산 등 QR을 붙일 수 있는 대부분의 물건에 사용할 수 있습니다.'],
    ['서비스 이용은 무료인가요?', '물건 등록과 관리 등 기본 서비스는 무료입니다. 실물 QR 태그는 제작·배송 비용이 발생할 수 있습니다.'],
  ] : [
    ['Is personal information printed on the QR?', 'No. Your phone number or email is not printed on the QR itself.'],
    ['Does the finder need an app?', 'No. They can scan with a phone camera and continue on the web.'],
    ['What can I use SafeTag on?', 'Bags, wallets, laptops, umbrellas, and most items where a QR can be attached.'],
    ['Is the service free?', 'Core item registration and management are free. Physical tags may have production and delivery costs.'],
  ]
  const [open, setOpen] = useState(0)
  return <section className="v4-faq" id="faq"><div className="v4-faq-heading"><span>05 / FAQ</span><h2>{ko ? <>궁금한 건<br /><i>여기에서.</i></> : <>Questions?<br /><i>Start here.</i></>}</h2></div><div className="v4-faq-list">{items.map(([q, a], i) => <article className={open === i ? 'open' : ''} key={q}><button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}><span>{q}</span><b>{open === i ? '−' : '+'}</b></button>{open === i && <p>{a}</p>}</article>)}</div></section>
}

export default function LandingV4({ locale, setLocale }: { locale: Locale; setLocale: (next: Locale) => void }) {
  return <div className="v4" id="top">
    <Header locale={locale} setLocale={setLocale} />
    <main><Hero locale={locale} /><div className="v4-manifesto"><span>ONE QR. FIND IT AGAIN.</span><h2>{locale === 'ko' ? <>잃어버린 뒤에도<br /><i>연결은 남아 있어야 합니다.</i></> : <>When things get lost,<br /><i>you need a connection, not another app.</i></>}</h2></div><Story locale={locale} /><Demo locale={locale} /><Principles locale={locale} /><FAQ locale={locale} /><section className="v4-cta"><div className="v4-cta-circle" /><span>06 / START</span><h2>{locale === 'ko' ? <>자주 잃어버리는 물건부터<br /><i>SafeTag를 붙여보세요.</i></> : <>Tag your first item.<br /><i>Give it a way back.</i></>}</h2><p>{locale === 'ko' ? '물건을 등록하고 QR을 붙이면 준비가 끝납니다.' : 'Setup takes about a minute.'}</p><div><a className="v4-primary" href={ROUTES.login}>{locale === 'ko' ? '무료로 시작하기' : 'Start for free'} ↗</a><a className="v4-secondary" href={ROUTES.order}>{locale === 'ko' ? 'QR 태그 보기' : 'View QR tags'} ↗</a></div></section></main>
    <footer className="v4-footer"><div><a className="v4-brand"><span>Safe</span>Tag<sup>®</sup></a><p>{locale === 'ko' ? 'QR 하나로 물건과 사람을 연결합니다.' : 'One QR. A way back.'}</p></div><div className="v4-footer-links"><a href={ROUTES.help}>Help</a><a href={ROUTES.privacy}>Privacy</a><a href={ROUTES.terms}>Terms</a></div><small>© 2026 SafeTag · SEOUL / WORLDWIDE</small></footer>
  </div>
}
