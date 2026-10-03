import { useEffect, useRef, useState } from "react"
import { ArrowDown, ArrowRight, Check, Menu, X, Bell, LayoutDashboard, Package, QrCode as QrIcon, MessageSquare, Settings, Search, Plus, ScanLine } from "lucide-react"
import QRCode from "qrcode"
import { QR_BASE_URL } from "@/constants"
import type { Locale } from "../content/landing-copy"
import { ROUTES } from "../content/story-timeline"

function QR({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const [src, setSrc] = useState<string>("")

  useEffect(() => {
    let cancelled = false
    const demoToken = "7f3c1e5a-2b4d-4a91-9c73-5d8e2f1a6b40"
    void QRCode.toDataURL(`${QR_BASE_URL}/${demoToken}`, {
      width: compact ? 180 : 640,
      margin: 1,
      errorCorrectionLevel: "H",
      color: { dark: "#0b5bd3", light: "#ffffff" },
    }).then((dataUrl) => {
      if (!cancelled) setSrc(dataUrl)
    }).catch(() => {
      if (!cancelled) setSrc("")
    })
    return () => { cancelled = true }
  }, [compact])

  return (
    <div className={`stx-qr ${className}`} aria-label="SafeTag QR 코드">
      {src ? <img src={src} alt="SafeTag QR 코드" /> : <div className="stx-qr-fallback"><QrIcon /></div>}
      {!compact && <span className="stx-qr-scan-line" aria-hidden="true" />}
    </div>
  )
}

function Logo() {
  return (
    <a href="#top" className="stx-logo" aria-label="SafeTag 홈">
      <img src="/safetag-logo.png" alt="" />
      <span>SafeTag</span>
    </a>
  )
}

function Header({ locale, setLocale }: { locale: Locale; setLocale: (next: Locale) => void }) {
  const [open, setOpen] = useState(false)
  const ko = locale === "ko"

  return (
    <header className="stx-header">
      <div className="stx-header-inner">
        <Logo />
        <nav className={open ? "stx-nav is-open" : "stx-nav"} aria-label="주요 메뉴">
          <a href="#story" onClick={() => setOpen(false)}>{ko ? "사용 방법" : "How it works"}</a>
          <a href="#product" onClick={() => setOpen(false)}>{ko ? "서비스" : "Product"}</a>
          <a href="#faq" onClick={() => setOpen(false)}>FAQ</a>
        </nav>
        <div className="stx-header-actions">
          <div className="stx-language" aria-label="언어 선택">
            <button className={ko ? "active" : ""} onClick={() => setLocale("ko")}>KR</button>
            <button className={!ko ? "active" : ""} onClick={() => setLocale("en")}>EN</button>
          </div>
          <a className="stx-header-cta" href={ROUTES.login}>{ko ? "내 물건 등록하기" : "Register an item"}<ArrowRight /></a>
          <button className="stx-menu" onClick={() => setOpen((v) => !v)} aria-label={open ? "메뉴 닫기" : "메뉴 열기"}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  )
}

function AppShell({ children, className = "", title = "SafeTag" }: { children: React.ReactNode; className?: string; title?: string }) {
  return (
    <div className={`stx-app-shell ${className}`}>
      <aside className="stx-app-sidebar">
        <div className="stx-app-brand"><img src="/safetag-logo.png" alt="" /><strong>SafeTag</strong></div>
        <nav>
          <span className="active"><LayoutDashboard />대시보드</span>
          <span><Package />내 물건</span>
          <span><QrIcon />QR 스티커</span>
          <span><MessageSquare />메시지</span>
          <span><Settings />설정</span>
        </nav>
        <div className="stx-app-user"><span>류주원</span><small>개인 계정</small></div>
      </aside>
      <div className="stx-app-main">
        <div className="stx-app-topbar"><div><strong>{title}</strong><span>내 물건을 안전하게 관리하세요.</span></div><div className="stx-app-top-actions"><Search /><Bell /><span className="stx-app-avatar">S</span></div></div>
        <div className="stx-app-content">{children}</div>
      </div>
    </div>
  )
}

function ProductTag({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "stx-tag stx-tag-compact" : "stx-tag"}>
      <div className="stx-tag-top"><span>SAFETAG</span><span className="stx-tag-hole" /></div>
      <QR compact={compact} />
      <div className="stx-tag-bottom"><strong>SCAN TO RETURN</strong><span>SAFE · SIMPLE · PRIVATE</span></div>
    </div>
  )
}

function LegacyRegisterScreen() {
  return (
    <AppShell title="물건 등록">
      <div className="stx-real-page-head"><div><small>내 물건 / 새 등록</small><h3>물건 등록</h3><p>새 물품을 등록하고 QR 태그를 연결하세요.</p></div><button><Plus />물건 등록</button></div>
      <div className="stx-real-grid">
        <div className="stx-real-card stx-upload-card"><div className="stx-real-card-title"><strong>사진 업로드</strong><span>선택사항</span></div><div className="stx-upload"><ProductTag compact /><div><strong>물건 사진을 업로드하세요</strong><span>PNG, JPG, WEBP 최대 5MB</span></div></div></div>
        <div className="stx-real-card"><div className="stx-real-card-title"><strong>기본 정보</strong><span>필수</span></div><label>물건 이름</label><div className="stx-input">노스페이스 백팩</div><label>설명</label><div className="stx-input muted">검정색 · 28L · 전면 포켓</div><label>카테고리</label><div className="stx-input">가방 <span>⌄</span></div><button className="stx-real-primary">물건 등록하기 <ArrowRight /></button></div>
      </div>
      <div className="stx-real-notice"><Check />구매한 SafeTag QR을 연결하면 분실 시 개인정보 없이 연락받을 수 있습니다.</div>
    </AppShell>
  )
}

function LegacyItemScreen() {
  return (
    <AppShell title="내 물건">
      <div className="stx-real-page-head"><div><small>내 물건</small><h3>등록된 물건</h3><p>QR로 연결된 물건을 한곳에서 관리하세요.</p></div><button><Plus />물건 등록</button></div>
      <div className="stx-item-toolbar"><div><Search /><span>물건 이름, 설명 또는 소유자 검색...</span></div><button>전체 · 3</button><button>내 물건 · 2</button></div>
      <div className="stx-real-items">
        <article className="stx-real-item featured"><div className="stx-real-item-image"><ProductTag compact /></div><div><div className="stx-item-line"><strong>노스페이스 백팩</strong><b>정상</b></div><span>가방 · 등록됨</span><div className="stx-item-meta"><span>QR 스캔 <strong>3</strong></span><span>등록일 <strong>09.28</strong></span></div></div><ArrowRight /></article>
        <article className="stx-real-item"><div className="stx-item-placeholder"><QrIcon /></div><div><strong>아이패드 프로</strong><span>전자기기 · 정상</span><div className="stx-item-meta"><span>QR 스캔 <strong>1</strong></span></div></div><ArrowRight /></article>
      </div>
    </AppShell>
  )
}

function LegacyScanScreen() {
  return (
    <AppShell title="QR 스캔">
      <div className="stx-public-browser"><div className="stx-public-brand"><img src="/safetag-logo.png" alt="" /><strong>SafeTag</strong></div><div className="stx-public-image"><ProductTag compact /></div><small>찾은 물건</small><h3>노스페이스 백팩</h3><p>이 물건의 주인에게 연락할 수 있습니다.</p><div className="stx-public-safe"><Check /><div><strong>개인정보는 공개되지 않습니다.</strong><span>SafeTag를 통해 안전하게 연결됩니다.</span></div></div><button>주인에게 연락하기 <ArrowRight /></button><span className="stx-public-note">SafeTag는 개인정보를 공개하지 않고 안전하게 연결해드립니다.</span></div></AppShell>
  )
}

function LegacyMessageScreen() {
  return (
    <AppShell title="메시지">
      <div className="stx-real-page-head"><div><small>SafeTag 연결</small><h3>주인에게 연락하기</h3><p>개인 연락처를 공개하지 않고 메시지를 전달합니다.</p></div></div>
      <div className="stx-message-layout"><div className="stx-conversation"><div className="stx-conversation-head"><span className="stx-avatar">S</span><div><strong>노스페이스 백팩</strong><small>SafeTag 연결</small></div><span className="stx-live">연결됨</span></div><div className="stx-chat"><div className="stx-chat-bubble">안녕하세요. 가방을 발견했습니다.</div><div className="stx-chat-bubble owner">감사합니다. 확인 후 연락드릴게요.</div></div><div className="stx-message-input">메시지를 입력하세요 <span>↑</span></div></div><div className="stx-message-side"><ScanLine /><strong>안전한 연결</strong><span>발견자와 주인이 SafeTag를 통해 연결됩니다.</span></div></div>
    </AppShell>
  )
}

function CapturedScreen({ src, alt }: { src: string; alt: string }) {
  return <figure className="stx-captured-screen"><img src={src} alt={alt} loading="lazy" /></figure>
}

function RegisterScreen() { return <CapturedScreen src="/assets/landing/dashboard-items-register.png" alt="실제 SafeTag 물건 등록 화면" /> }
function ItemScreen() { return <CapturedScreen src="/assets/landing/dashboard-items.png" alt="실제 SafeTag 내 물건 화면" /> }
function ScanScreen() { return <CapturedScreen src="/assets/landing/dashboard-screen.png" alt="실제 SafeTag 서비스 화면" /> }
function MessageScreen() { return <CapturedScreen src="/assets/landing/dashboard-items-balanced.png" alt="실제 SafeTag 내 물건 화면" /> }

function StoryScreen({ step }: { step: number }) {
  const screens = [<RegisterScreen />, <ItemScreen />, <ScanScreen />, <MessageScreen />]
  return screens[step] ?? screens[0]
}

function Hero({ locale }: { locale: Locale }) {
  const ko = locale === "ko"
  return (
    <section className="stx-hero" id="top">
      <div className="stx-hero-copy">
        <span className="stx-eyebrow">{ko ? "QR 분실물 안심 연결 서비스" : "QR lost-and-found connection"}</span>
        <h1>{ko ? <>잃어버린 물건,<br /><em>QR로 다시 찾으세요.</em></> : <>Lost things,<br /><em>connected again.</em></>}</h1>
        <p>{ko ? "SafeTag QR을 물건에 붙여두면 발견자가 스캔해 주인에게 바로 연락할 수 있습니다." : "SafeTag connects a lost item and its finder with one QR."}</p>
        <div className="stx-hero-actions">
          <a className="stx-button stx-button-dark" href={ROUTES.login}>{ko ? "내 물건 등록하기" : "Register an item"}<ArrowRight /></a>
          <a className="stx-link-button" href="#story">{ko ? "어떻게 작동하나요" : "How it works"}<ArrowDown /></a>
        </div>
      </div>
      <div className="stx-hero-product">
        <div className="stx-product-orbit" />
        <div className="stx-product-tag-wrap"><ProductTag /></div>
        <div className="stx-hero-phone"><ScanScreen /></div>
      </div>
      <div className="stx-hero-bottom"><span>SAFETAG</span><span>{ko ? "붙이고 · 등록하고 · 발견을 기다리세요" : "Tag it · Register it · Let it reconnect"}</span><span>2026</span></div>
    </section>
  )
}

function Story({ locale }: { locale: Locale }) {
  const ko = locale === "ko"
  const ref = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    let frame = 0

    const updateActive = () => {
      frame = 0
      const rect = el.getBoundingClientRect()
      const sectionTop = rect.top + window.scrollY
      const scrollRange = Math.max(1, el.offsetHeight - window.innerHeight)
      const rawProgress = (window.scrollY - sectionTop) / scrollRange
      const progress = Math.max(0, Math.min(0.999999, rawProgress))
      const nextStep = Math.min(3, Math.floor(progress * 4))

      setActive((current) => current === nextStep ? current : nextStep)
    }

    const requestUpdate = () => {
      if (frame) return
      frame = window.requestAnimationFrame(updateActive)
    }

    updateActive()
    window.addEventListener("scroll", requestUpdate, { passive: true })
    window.addEventListener("resize", requestUpdate)

    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener("scroll", requestUpdate)
      window.removeEventListener("resize", requestUpdate)
    }
  }, [])

  const data = ko
    ? [
        ["QR을 물건에 붙입니다.", "물건을 SafeTag에 등록하고 QR 태그를 부착하세요."],
        ["물건을 잃어버립니다.", "QR에는 개인정보를 직접 표시하지 않습니다."],
        ["발견자는 QR을 스캔합니다.", "별도 앱 설치 없이 휴대폰 카메라로 바로 연결됩니다."],
        ["주인에게 연락합니다.", "발견자와 주인이 SafeTag를 통해 안전하게 연락합니다."],
      ]
    : [
        ["Tag your item.", "Attach a SafeTag QR and register the item."],
        ["The connection stays.", "Even when the item is lost, its QR remains connected."],
        ["A finder scans.", "No app download. Just scan the QR with a phone camera."],
        ["You reconnect.", "Messages go through SafeTag without exposing private contact details."],
      ]

  return (
    <section className="stx-story" id="story" ref={ref}>
      <div className="stx-story-sticky">
        <div className="stx-story-heading">
          <span className="stx-eyebrow">{ko ? "사용 방법" : "HOW IT WORKS"}</span>
          <h2>{ko ? <>잃어버려도,<br /><em>찾을 방법은 남아있습니다.</em></> : <>One QR.<br /><em>A way back.</em></>}</h2>
        </div>
        <div className="stx-story-stage">
          <div className="stx-story-screen"><StoryScreen step={active} /></div>
          <div className="stx-story-progress"><span style={{ width: `${(active + 1) * 25}%` }} /></div>
        </div>
 
        <div className="stx-story-triggers" aria-hidden="true">
          {data.map((_, i) => <div key={i} data-story-step={i} className="stx-story-trigger" />)}
        </div>       <div className="stx-story-copy">
          <span>0{active + 1} / 04</span>
          <h3>{data[active][0]}</h3>
          <p>{data[active][1]}</p>
          <div className="stx-story-dots">{data.map((_, i) => <button key={i} className={active === i ? "active" : ""} onClick={() => {
            const target = ref.current
            if (!target) return
            const y = target.offsetTop + (target.offsetHeight - window.innerHeight) * (i / 4)
            window.scrollTo({ top: y, behavior: "smooth" })
          }} aria-label={`스토리 ${i + 1}`} />)}</div>
        </div>
      </div>
    </section>
  )
}

function ProductShowcase({ locale }: { locale: Locale }) {
  const ko = locale === "ko"
  return (
    <section className="stx-product" id="product">
      <div className="stx-product-heading">
        <span className="stx-eyebrow">{ko ? "실제 서비스 경험" : "THE PRODUCT"}</span>
        <h2>{ko ? <>직접 써보면<br /><em>더 간단합니다.</em></> : <>See the product.<br /><em>Not a mockup.</em></>}</h2>
        <p>{ko ? "물건 등록부터 발견자 연락까지 필요한 기능을 한곳에 담았습니다." : "The product flow, from registration to QR scan and safe contact."}</p>
      </div>
      <div className="stx-product-grid">
        <div className="stx-product-panel stx-panel-large"><RegisterScreen /><div className="stx-panel-label"><span>01</span>{ko ? "물건 등록" : "Register"}</div></div>
        <div className="stx-product-panel"><ItemScreen /><div className="stx-panel-label"><span>02</span>{ko ? "물건 관리" : "Manage"}</div></div>
        <div className="stx-product-panel stx-panel-dark"><ScanScreen /><div className="stx-panel-label"><span>03</span>{ko ? "발견자 스캔" : "Finder scan"}</div></div>
        <div className="stx-product-panel"><MessageScreen /><div className="stx-panel-label"><span>04</span>{ko ? "안전한 연락" : "Safe contact"}</div></div>
      </div>
    </section>
  )
}

function Principles({ locale }: { locale: Locale }) {
  const ko = locale === "ko"
  const items = ko
    ? [["발견자는 앱이 필요 없습니다.", "QR을 스캔하면 웹에서 바로 시작합니다."], ["개인 연락처를 직접 공개하지 않습니다.", "SafeTag를 통해 발견자와 주인을 연결합니다."], ["미리 준비해둘 수 있습니다.", "자주 잃어버리는 물건부터 SafeTag로 보호하세요."]]
    : [["No app for the finder.", "Scan the QR and continue on the web."], ["Private contact by design.", "SafeTag handles the connection without exposing details."], ["Start small.", "Protect the things you are most likely to lose."]]

  return (
    <section className="stx-principles">
      <div className="stx-principles-heading"><span className="stx-eyebrow">{ko ? "왜 SafeTag인가" : "THE SAFE WAY"}</span><h2>{ko ? <>연락처를 공개하지 않아도<br /><em>물건을 돌려받을 수 있습니다.</em></> : <>Keep it simple.<br /><em>Keep what matters.</em></>}</h2></div>
      <div className="stx-principles-list">{items.map(([title, body], i) => <article key={title}><span>0{i + 1}</span><div><h3>{title}</h3><p>{body}</p></div><ArrowRight /></article>)}</div>
    </section>
  )
}

function FAQ({ locale }: { locale: Locale }) {
  const ko = locale === "ko"
  const items = ko
    ? [["개인정보가 QR에 노출되나요?", "아니요. QR 자체에 전화번호나 이메일을 적는 방식이 아닙니다."], ["발견자가 앱을 설치해야 하나요?", "아니요. 휴대폰 카메라로 QR을 스캔해 웹에서 진행합니다."], ["어떤 물건에 사용할 수 있나요?", "가방, 지갑, 노트북, 우산 등 QR을 붙일 수 있는 대부분의 물건에 사용할 수 있습니다."], ["서비스 이용은 무료인가요?", "물건 등록과 관리 등 기본 서비스는 무료입니다. 실물 QR 태그는 제작·배송 비용이 발생할 수 있습니다."]]
    : [["Is personal information printed on the QR?", "No. Your phone number or email is not printed on the QR itself."], ["Does the finder need an app?", "No. They can scan with a phone camera and continue on the web."], ["What can I use SafeTag on?", "Bags, wallets, laptops, umbrellas, and most items where a QR can be attached."], ["Is the service free?", "Core item registration and management are free. Physical tags may have production and delivery costs."]]
  const [open, setOpen] = useState(0)

  return (
    <section className="stx-faq" id="faq">
      <div className="stx-faq-heading"><span className="stx-eyebrow">FAQ</span><h2>{ko ? <>궁금한 건<br /><em>여기에서.</em></> : <>Questions?<br /><em>Start here.</em></>}</h2></div>
      <div className="stx-faq-list">{items.map(([q, a], i) => <article key={q} className={open === i ? "open" : ""}><button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}><span>{q}</span><b>{open === i ? "−" : "+"}</b></button>{open === i && <p>{a}</p>}</article>)}</div>
    </section>
  )
}

export default function LandingV4({ locale, setLocale }: { locale: Locale; setLocale: (next: Locale) => void }) {
  return (
    <div className="stx-landing" id="top">
      <Header locale={locale} setLocale={setLocale} />
      <main>
        <Hero locale={locale} />
        <Story locale={locale} />
        <ProductShowcase locale={locale} />
        <Principles locale={locale} />
        <FAQ locale={locale} />
        <section className="stx-final">
          <div className="stx-final-inner">
            <span className="stx-eyebrow">{locale === "ko" ? "SAFE TAG" : "SAFE TAG"}</span>
            <h2>{locale === "ko" ? <>소중한 물건에<br /><em>SafeTag를 붙여보세요.</em></> : <>Before it gets lost,<br /><em>SafeTag.</em></>}</h2>
            <p>{locale === "ko" ? "잃어버린 뒤가 아니라, 잃어버리기 전에 준비하세요." : "Give your things a way back with one QR."}</p>
            <div className="stx-final-actions">
              <a className="stx-button stx-button-light" href={ROUTES.login}>{locale === "ko" ? "내 물건 등록하기" : "Register an item"}<ArrowRight /></a>
              <a className="stx-final-secondary" href={ROUTES.order}>{locale === "ko" ? "QR 태그 구매하기" : "Buy a QR tag"}<ArrowRight /></a>
            </div>
          </div>
        </section>
      </main>
      <footer className="stx-footer">
        <div><Logo /><p>{locale === "ko" ? "QR 하나로 잃어버린 물건과 주인을 연결합니다." : "One QR. A way back."}</p></div>
        <div className="stx-footer-links"><a href={ROUTES.help}>Help</a><a href={ROUTES.privacy}>Privacy</a><a href={ROUTES.terms}>Terms</a></div>
        <small>© 2026 SafeTag</small>
      </footer>
    </div>
  )
}
