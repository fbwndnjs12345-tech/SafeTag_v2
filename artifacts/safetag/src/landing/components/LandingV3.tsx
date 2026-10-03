import { useEffect, useRef, useState } from "react"
import { ArrowDown, ArrowRight, Check, Menu, X } from "lucide-react"
import type { Locale } from "../content/landing-copy"
import { ROUTES } from "../content/story-timeline"

function QR({ className = "" }: { className?: string }) {
  return (
    <div className={`stx-qr ${className}`}>
      <img src="/assets/safetag-qr.svg" alt="" />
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

function ProductTag({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "stx-tag stx-tag-compact" : "stx-tag"}>
      <div className="stx-tag-top"><span>SAFETAG</span><span className="stx-tag-hole" /></div>
      <QR />
      <div className="stx-tag-bottom"><strong>SCAN TO RETURN</strong><span>SAFE · SIMPLE · PRIVATE</span></div>
    </div>
  )
}

function AppShell({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`stx-app-shell ${className}`}>{children}</div>
}

function RegisterScreen() {
  return (
    <AppShell className="stx-register-screen">
      <div className="stx-screen-top"><div className="stx-mini-logo"><img src="/safetag-logo.png" alt="" /></div><span>물건 등록</span><span className="stx-screen-dot" /></div>
      <div className="stx-screen-title"><small>SafeTag</small><strong>새 물건 등록</strong><span>QR 태그와 물건을 연결하세요.</span></div>
      <div className="stx-form-photo"><div><ProductTag compact /></div><span>사진 추가</span></div>
      <div className="stx-field"><label>물건 이름</label><div>노스페이스 백팩</div></div>
      <div className="stx-field"><label>카테고리</label><div>가방 <span>⌄</span></div></div>
      <button className="stx-screen-button">내 물건 등록하기 <ArrowRight /></button>
    </AppShell>
  )
}

function ItemScreen() {
  return (
    <AppShell className="stx-item-screen">
      <div className="stx-screen-top"><span className="stx-mini-back">‹</span><span>내 물건</span><span>•••</span></div>
      <div className="stx-item-image"><ProductTag compact /></div>
      <div className="stx-item-heading"><div><strong>노스페이스 백팩</strong><span>가방 · 등록됨</span></div><span className="stx-status">정상</span></div>
      <div className="stx-item-stats"><div><small>QR 스캔</small><strong>3</strong></div><div><small>등록일</small><strong>09.28</strong></div><div><small>상태</small><strong>정상</strong></div></div>
      <div className="stx-item-row"><span><b>QR 연결</b><small>이 물건의 고유 QR입니다.</small></span><QR className="stx-row-qr" /></div>
    </AppShell>
  )
}

function ScanScreen() {
  return (
    <AppShell className="stx-scan-screen">
      <div className="stx-screen-top"><div className="stx-mini-logo"><img src="/safetag-logo.png" alt="" /></div><span>SafeTag</span><span /></div>
      <div className="stx-scan-hero"><div className="stx-scan-photo"><ProductTag compact /></div></div>
      <div className="stx-scan-copy"><small>찾은 물건</small><strong>노스페이스 백팩</strong><span>이 물건의 주인에게 연락할 수 있습니다.</span></div>
      <div className="stx-scan-info"><Check /><div><strong>개인정보는 공개되지 않습니다.</strong><span>SafeTag를 통해 안전하게 연결됩니다.</span></div></div>
      <button className="stx-screen-button">주인에게 연락하기 <ArrowRight /></button>
    </AppShell>
  )
}

function MessageScreen() {
  return (
    <AppShell className="stx-message-screen">
      <div className="stx-screen-top"><span className="stx-mini-back">‹</span><span>주인에게 연락하기</span><span /></div>
      <div className="stx-message-item"><div className="stx-avatar">S</div><div><strong>노스페이스 백팩</strong><span>SafeTag 연결</span></div></div>
      <div className="stx-chat">
        <div className="stx-chat-bubble">안녕하세요. 가방을 발견했습니다.</div>
        <div className="stx-chat-bubble owner">감사합니다. 확인 후 연락드릴게요.</div>
      </div>
      <div className="stx-message-input">메시지를 입력하세요 <span>↑</span></div>
      <small className="stx-message-note">로그인 없이 안전하게 전달됩니다.</small>
    </AppShell>
  )
}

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

    const triggers = Array.from(el.querySelectorAll<HTMLElement>("[data-story-step]"))
    if (!triggers.length) return

    const updateFromPosition = () => {
      const viewportCenter = window.innerHeight * 0.5
      let closest = 0
      let closestDistance = Number.POSITIVE_INFINITY

      triggers.forEach((trigger, index) => {
        const rect = trigger.getBoundingClientRect()
        const center = rect.top + rect.height * 0.5
        const distance = Math.abs(center - viewportCenter)
        if (distance < closestDistance) { closestDistance = distance; closest = index }
      })
      setActive((current) => current === closest ? current : closest)
    }

    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => Math.abs(a.boundingClientRect.top) - Math.abs(b.boundingClientRect.top))
      if (visible[0]) {
        const index = Number((visible[0].target as HTMLElement).dataset.storyStep ?? 0)
        setActive((current) => current === index ? current : index)
      } else updateFromPosition()
    }, { threshold: [0.2, 0.5, 0.8] })

    triggers.forEach((trigger) => observer.observe(trigger))
    updateFromPosition()
    return () => observer.disconnect()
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
