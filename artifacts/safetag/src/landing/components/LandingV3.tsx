import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../content/landing-copy'
import { copy } from '../content/landing-copy'
import { ROUTES } from '../content/story-timeline'

type StoryStep = 'tag' | 'lost' | 'scan' | 'connect'

function QR({ className='' }: { className?: string }) {
  return <div className={`v3-qr ${className}`}><img src="/assets/safetag-qr.svg" alt="" /></div>
}

function useReveal() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const nodes = root.querySelectorAll('[data-reveal]')
    const io = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) entry.target.classList.add('is-visible')
    }), { threshold: 0.14 })
    nodes.forEach((node) => io.observe(node))
    return () => io.disconnect()
  }, [])
  return ref
}

function Hero({ locale }: { locale: Locale }) {
  const ko = locale === 'ko'
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !window.matchMedia('(pointer:fine)').matches) return
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX-r.left)/r.width-.5
      const y = (e.clientY-r.top)/r.height-.5
      el.style.setProperty('--mx', String(x))
      el.style.setProperty('--my', String(y))
    }
    const leave = () => { el.style.setProperty('--mx','0'); el.style.setProperty('--my','0') }
    el.addEventListener('pointermove', move, {passive:true})
    el.addEventListener('pointerleave', leave)
    return () => { el.removeEventListener('pointermove',move); el.removeEventListener('pointerleave',leave) }
  }, [])
  return <section className="v3-hero" ref={ref}>
    <div className="v3-noise" />
    <div className="v3-hero-copy">
      <span className="v3-eyebrow"><i /> {ko ? 'QR 기반 분실물 연결 서비스' : 'QR-powered lost & found'}</span>
      <h1>{ko ? <>잃어버린 물건에<br /><span>돌아오는 길</span>을 만드세요.</> : <>Give lost things<br /><span>a way back.</span></>}</h1>
      <p>{ko ? '물건에 SafeTag를 붙여두면, 발견자는 QR을 스캔하고 주인에게 안전하게 연락할 수 있습니다.' : 'Put a SafeTag on your item. A finder scans it and can safely reach the owner.'}</p>
      <div className="v3-actions">
        <a className="v3-btn v3-btn-light" href={ROUTES.login}>{ko ? '무료로 시작하기' : 'Get started'} <b>↗</b></a>
        <a className="v3-link" href="#story">{ko ? '직접 확인하기' : 'See how it works'} <b>↓</b></a>
      </div>
      <div className="v3-proof"><span>✓ {ko ? '앱 설치 불필요' : 'No app required'}</span><span>✓ {ko ? '개인정보 비공개' : 'Private by design'}</span></div>
    </div>
    <div className="v3-hero-stage" aria-label={ko ? 'SafeTag QR 제품 미리보기' : 'SafeTag QR preview'}>
      <div className="v3-orbit orbit-a"/><div className="v3-orbit orbit-b"/>
      <div className="v3-hero-card">
        <div className="v3-card-top"><span>SAFETAG</span><small>01 / 01</small></div>
        <QR />
        <div className="v3-card-bottom"><strong>{ko ? '스캔하면 연결됩니다' : 'SCAN TO RECONNECT'}</strong><span>SAFE / PRIVATE / SIMPLE</span></div>
        <div className="v3-beam"/>
      </div>
      <div className="v3-float f1"><i/> <small>{ko?'등록 완료':'REGISTERED'}</small><b>{ko?'내 물건':'MY ITEM'}</b></div>
      <div className="v3-float f2"><i/> <small>{ko?'발견자 스캔':'FINDER SCANS'}</small><b>{ko?'연결 중':'CONNECTING'}</b></div>
      <div className="v3-float f3"><i/> <small>{ko?'주인 알림':'OWNER ALERT'}</small><b>{ko?'연결 완료':'CONNECTED'}</b></div>
      <div className="v3-scroll">SCROLL <span>↓</span></div>
    </div>
  </section>
}

function Story({ locale }: { locale: Locale }) {
  const ko = locale === 'ko'
  const [step,setStep] = useState<StoryStep>('tag')
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root=ref.current
    if(!root) return
    let raf=0
    const update=()=>{
      const r=root.getBoundingClientRect()
      const total=Math.max(1,r.height-window.innerHeight)
      const p=Math.max(0,Math.min(0.999,-r.top/total))
      const next=p<.25?'tag':p<.5?'lost':p<.75?'scan':'connect'
      setStep(next as StoryStep)
      root.style.setProperty('--p',String(p))
      raf=requestAnimationFrame(update)
    }
    raf=requestAnimationFrame(update)
    return()=>cancelAnimationFrame(raf)
  },[])
  const scenes=[
    {id:'tag' as StoryStep,n:'01',title:ko?'물건에 하나 붙여두세요.':'Tag it once.',body:ko?'가방, 지갑, 노트북. QR 하나면 준비가 끝납니다.':'Bag, wallet, laptop. One QR is all you need.',visual:<><div className="v3-object bag"/><QR className="on-object"/></>},
    {id:'lost' as StoryStep,n:'02',title:ko?'잃어버리는 순간에도':'02 / If it gets lost,',body:ko?'물건은 여전히 SafeTag와 연결되어 있습니다.':'your item is still connected to you.',visual:<div className="v3-radar"><i/><i/><i/><b>LOST</b></div>},
    {id:'scan' as StoryStep,n:'03',title:ko?'누군가 발견하면,':'03 / When someone finds it,',body:ko?'카메라로 QR을 한 번 스캔합니다.':'they scan the QR with their camera.',visual:<div className="v3-phone"><div><QR/><span/></div></div>},
    {id:'connect' as StoryStep,n:'04',title:ko?'그리고 안전하게 연결됩니다.':'04 / Then you reconnect.',body:ko?'개인정보를 직접 공개하지 않고 연락할 수 있습니다.':'Without exposing your private contact details.',visual:<div className="v3-connect"><span>FINDER</span><b>↕</b><span>OWNER</span><i/></div>}
  ]
  return <section className="v3-story" id="story" ref={ref}>
    <div className="v3-story-sticky">
      <div className="v3-story-head"><span>THE STORY</span><b>{step==='tag'?'01':step==='lost'?'02':step==='scan'?'03':'04'} / 04</b></div>
      <div className="v3-story-progress"><i/><i/><i/><i/></div>
      <div className="v3-story-stage">
        {scenes.map((s)=><article key={s.id} className={step===s.id?'active':''}><div className="v3-story-visual">{s.visual}</div><div className="v3-story-copy"><small>{s.n}</small><h2>{s.title}</h2><p>{s.body}</p></div></article>)}
      </div>
      <div className="v3-story-bottom">{ko?'스크롤하면 SafeTag의 연결 과정을 확인할 수 있습니다.':'Scroll to see the connection happen.'}</div>
    </div>
  </section>
}

function ProductDemo({locale}:{locale:Locale}) {
  const ko=locale==='ko'
  const [step,setStep]=useState(0)
  const labels=ko?['물건 선택','QR 부착','분실','발견','연결']:['Choose','Tag','Lost','Found','Reconnect']
  return <section className="v3-demo" id="demo">
    <div className="v3-demo-intro" data-reveal><span>TRY IT</span><h2>{ko?<>설명보다<br /><em>직접 보는 게 빠릅니다.</em></>:<>See the idea.<br /><em>Don’t just read it.</em></>}</h2><p>{ko?'실제 서비스 흐름을 축약한 인터랙티브 데모입니다.':'A compact interactive preview of the real flow.'}</p></div>
    <div className="v3-demo-panel" data-reveal>
      <div className="v3-demo-steps">{labels.map((x,i)=><button key={x} className={i===step?'active':''} onClick={()=>setStep(i)}><b>0{i+1}</b>{x}</button>)}</div>
      <div className="v3-demo-screen">
        <div className="v3-demo-copy"><small>SAFETAG / LIVE DEMO</small><h3>{[ko?'내 물건을 준비합니다.': 'Start with your item.',ko?'QR을 붙입니다.':'Attach the QR.',ko?'물건을 잃어버렸습니다.':'It gets lost.',ko?'발견자가 스캔합니다.':'A finder scans it.',ko?'다시 연결됩니다.':'You reconnect.'][step]}</h3><p>{[ko?'가방·지갑·열쇠 등 어떤 물건에도 사용할 수 있습니다.':'Use it for bags, wallets, keys, and more.',ko?'등록한 QR은 해당 물건과 연결됩니다.':'Your QR is linked to the item.',ko?'물건이 없어져도 연결은 남아 있습니다.':'The connection stays even when the item is gone.',ko?'앱을 설치할 필요 없이 카메라로 스캔합니다.':'No app. Just scan with a camera.',ko?'발견자와 주인이 안전하게 연결됩니다.':'Finder and owner can connect safely.'][step]}</p></div>
        <div className={`v3-demo-art step-${step}`}>
          <div className="v3-demo-item"><div className="v3-demo-item-shape"/>{step>0&&<QR/>}</div>
          {step===3&&<div className="v3-mini-phone"><QR/></div>}
          {step===4&&<div className="v3-mini-connect"><span>FINDER</span><b>↕</b><span>OWNER</span></div>}
        </div>
      </div>
    </div>
  </section>
}

function Trust({locale}:{locale:Locale}) {
  const ko=locale==='ko'
  const items=ko?[
    ['01','발견자는 앱을 설치하지 않아도 됩니다.','QR을 카메라로 스캔하면 바로 연결 흐름을 시작할 수 있습니다.'],
    ['02','연락처를 직접 공개하지 않습니다.','SafeTag를 통해 필요한 연락만 주고받을 수 있습니다.'],
    ['03','서비스와 실물 QR을 분리했습니다.','서비스는 무료로 사용하고, QR 태그만 별도로 준비할 수 있습니다.']
  ]:[
    ['01','No app for the finder.','Scan the QR with a camera and start the connection.'],
    ['02','Your contact stays private.','SafeTag handles the contact flow without exposing it directly.'],
    ['03','Service and physical tag stay simple.','Use the service for free and add a physical QR when you need it.']
  ]
  return <section className="v3-trust"><div className="v3-trust-title" data-reveal><span>WHY SAFETAG</span><h2>{ko?<>잃어버린 뒤가 아니라,<br /><em>잃어버리기 전에.</em></>:<>Prepare before the loss.<br /><em>Reconnect after it.</em></>}</h2></div><div className="v3-trust-grid">{items.map(([n,t,b])=><article key={n} data-reveal><b>{n}</b><h3>{t}</h3><p>{b}</p></article>)}</div></section>
}

function FAQ({locale}:{locale:Locale}) {
  const ko=locale==='ko'
  const items=ko?[
    ['개인정보가 공개되나요?','아니요. SafeTag는 전화번호나 이메일을 QR에 직접 노출하지 않는 방식으로 설계되어 있습니다.'],
    ['발견자가 앱을 설치해야 하나요?','아니요. QR을 스마트폰 카메라로 스캔해 웹에서 바로 연결할 수 있습니다.'],
    ['QR은 어디에 붙일 수 있나요?','가방, 지갑, 노트북, 우산 등 QR을 부착할 수 있는 대부분의 물건에 사용할 수 있습니다.'],
    ['SafeTag 서비스는 무료인가요?','물건 등록과 관리 등 서비스 이용은 무료입니다. 실물 QR 태그는 제작·배송 비용이 발생할 수 있습니다.']
  ]:[
    ['Is my personal information public?','No. SafeTag is designed so your phone number or email is not printed on the QR itself.'],
    ['Does the finder need an app?','No. They can scan the QR with a phone camera and continue on the web.'],
    ['What can I tag?','Bags, wallets, laptops, umbrellas, and most items where a QR can be attached.'],
    ['Is SafeTag free?','Registering and managing items is free. Physical QR tags may have production and delivery costs.']
  ]
  const [open,setOpen]=useState(0)
  return <section className="v3-faq" id="faq"><div className="v3-faq-title" data-reveal><span>FAQ</span><h2>{ko?'궁금한 것만, 바로 답합니다.':'The answers you need.'}</h2></div><div className="v3-faq-list">{items.map(([q,a],i)=><article key={q} data-reveal className={open===i?'open':''}><button onClick={()=>setOpen(open===i?-1:i)} aria-expanded={open===i}><span>{q}</span><b>{open===i?'−':'+'}</b></button>{open===i&&<p>{a}</p>}</article>)}</div></section>
}

export default function LandingV3({locale,setLocale}:{locale:Locale;setLocale:(next:Locale)=>void}) {
  const root=useReveal()
  const ko=locale==='ko'
  return <div className="v3" ref={root}>
    <header className="v3-nav"><a href="#top" className="v3-logo"><span>Safe</span>Tag</a><nav><a href="#story">{ko?'작동 방식':'How it works'}</a><a href="#demo">{ko?'체험':'Demo'}</a><a href="#faq">FAQ</a></nav><div className="v3-nav-right"><div className="v3-lang"><button className={ko?'on':''} onClick={()=>setLocale('ko')}>KO</button><button className={!ko?'on':''} onClick={()=>setLocale('en')}>EN</button></div><a className="v3-nav-cta" href={ROUTES.login}>{ko?'시작하기':'Get started'} ↗</a></div></header>
    <main id="top">
      <Hero locale={locale}/>
      <div className="v3-statement" data-reveal><span>ONE QR / ONE CONNECTION</span><h2>{ko?'물건을 잃어버렸을 때 필요한 건\n복잡한 앱이 아니라 연결 하나입니다.':'When something gets lost,\nyou need a connection — not another app.'}</h2></div>
      <Story locale={locale}/>
      <ProductDemo locale={locale}/>
      <Trust locale={locale}/>
      <FAQ locale={locale}/>
      <section className="v3-final" data-reveal><div className="v3-final-orbit"/><span>SAFE TAG / 2026</span><h2>{ko?<>첫 번째 물건에<br /><em>SafeTag를 붙여보세요.</em></>:<>Tag your first item.<br /><em>Make the way back.</em></>}</h2><p>{ko?'등록은 1분이면 충분합니다.':'Setup takes about a minute.'}</p><div><a className="v3-btn v3-btn-light" href={ROUTES.login}>{ko?'무료로 시작하기':'Get started'} ↗</a><a className="v3-btn v3-btn-outline" href={ROUTES.order}>{ko?'QR 스티커 보기':'Get a QR tag'} ↗</a></div></section>
    </main>
    <footer className="v3-footer"><div><a className="v3-logo"><span>Safe</span>Tag</a><p>{ko?'QR 하나로 물건과 사람을 연결합니다.':'One QR. A safer way back.'}</p></div><div><span>SAFE TAG</span><a href={ROUTES.help}>{ko?'도움말':'Help'}</a><a href={ROUTES.privacy}>{ko?'개인정보처리방침':'Privacy'}</a><a href={ROUTES.terms}>{ko?'이용약관':'Terms'}</a></div><small>© 2026 SafeTag. SEOUL / WORLDWIDE</small></footer>
  </div>
}
