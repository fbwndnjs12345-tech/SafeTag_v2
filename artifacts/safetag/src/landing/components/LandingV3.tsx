import { useEffect, useRef, useState } from "react"
import { ArrowDown, ArrowRight, Bell, Check, ChevronDown, Image as ImageIcon, LayoutDashboard, Menu, MessageSquare, Package, Plus, QrCode, Search, Settings, ShieldCheck, X } from "lucide-react"
import type { Locale } from "../content/landing-copy"
import { ROUTES } from "../content/story-timeline"

const items = ["검정 백팩", "아이폰 17 Pro", "에어팟 Pro", "노트북", "우산"]
type Active = "home" | "items" | "register" | "messages"

function Shell({ title, active, children }: { title: string; active: Active; children: React.ReactNode }) {
  const nav = [["home", "대시보드", LayoutDashboard], ["items", "내 물건", Package], ["register", "물건 등록", Plus], ["messages", "메시지", MessageSquare], ["settings", "설정", Settings]] as const
  return <div className="stx-demo-shell"><aside className="stx-demo-sidebar"><div className="stx-demo-brand"><img src="/safetag-logo.png" alt=""  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/><strong>SafeTag</strong></div><span className="stx-demo-nav-label">메뉴</span><nav>{nav.map(([id, label, Icon]) => <span key={id} className={active === id ? "is-active" : ""}><Icon />{label}{id === "items" && <b>5</b>}</span>)}</nav><div className="stx-demo-user"><span className="stx-demo-avatar">S</span><div><strong>SafeTag 사용자</strong><small>데모 계정</small></div></div></aside><div className="stx-demo-main"><header className="stx-demo-topbar"><div><strong>{title}</strong><small>SafeTag 데모 계정</small></div><div className="stx-demo-top-actions"><Bell /><span className="stx-demo-avatar">S</span></div></header><div className="stx-demo-content">{children}</div></div></div>
}
function Head({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description: string; action?: string }) { return <div className="stx-demo-page-head"><div>{eyebrow && <small>{eyebrow}</small>}<h3>{title}</h3><p>{description}</p></div>{action && <button className="stx-demo-primary"><Plus />{action}</button>}</div> }
function Register() { return <Shell title="물건 등록" active="register"><Head eyebrow="내 물건 / 새 등록" title="물건 등록" description="새 물품을 등록하고 QR 태그를 연결하세요." action="물건 등록" /><div className="stx-demo-register-grid"><section className="stx-demo-card"><div className="stx-demo-card-head"><strong>사진 업로드</strong><small>선택사항</small></div><div className="stx-demo-upload"><div className="stx-demo-photo"><ImageIcon /></div><div><strong>물건 사진을 업로드하세요</strong><span>PNG, JPG, WEBP 최대 5MB</span></div></div></section><section className="stx-demo-card stx-demo-form"><div className="stx-demo-card-head"><strong>기본 정보</strong><small>필수</small></div><label>물건 이름<input value="검정 백팩" readOnly /></label><label>설명<textarea value="검정색 · 28L · 전면 포켓" readOnly /></label><label>카테고리<button className="stx-demo-select">가방 <ChevronDown /></button></label><button className="stx-demo-primary stx-demo-submit">물건 등록하기 <ArrowRight /></button></section></div><div className="stx-demo-notice"><ShieldCheck />구매한 SafeTag QR을 연결하면 개인정보 없이 연락받을 수 있습니다.</div></Shell> }
function Items() { return <Shell title="내 물건" active="items"><Head title="내 물건" description="등록한 물품을 한곳에서 관리하세요. 총 5개 표시됨" action="물건 등록" /><section className="stx-demo-card stx-demo-items-panel"><strong>물품 검색</strong><div className="stx-demo-search"><Search /><span>물건 이름, 설명 또는 소유자 검색...</span></div><div className="stx-demo-filter-row"><div><b>물품 구분</b><div className="stx-demo-pills"><button className="is-active">전체 <i>5</i></button><button>내 물건 <i>5</i></button><button>공동 사용 <i>0</i></button></div></div><div className="stx-demo-filter"><b>상세 필터</b><div><button>모든 상태 <ChevronDown /></button><button>모든 카테고리 <ChevronDown /></button></div></div></div><hr /><strong>5개의 물품</strong></section><div className="stx-demo-item-grid">{items.map((item, i) => <article className="stx-demo-item-card" key={item}><div className={`stx-demo-item-art art-${i}`}><span>등록됨</span>{i === 0 && <QrCode />}</div><strong>{item}</strong><small>{i % 2 ? "전자기기 · 정상" : "가방 · 정상"}</small><div><span>QR 스캔 <b>{i + 1}</b></span><span>보기 <ArrowRight /></span></div></article>)}</div></Shell> }
function Scan() {
  return (
    <div className="stx-demo-scan stx-demo-finder-scene">
      <div className="stx-demo-scan-scene">
        <div className="stx-demo-ground" />
        <div className="stx-demo-scene-object">
          <div className="stx-demo-backpack">
            <div className="stx-demo-strap" />
            <div className="stx-demo-qr-tag"><QrCode /></div>
          </div>
        </div>

        <div className="stx-demo-finder-phone">
          <div className="stx-demo-finder-phone-body">
            <div className="stx-demo-phone-screen">
              <div className="stx-demo-phone-camera">
                <div className="stx-demo-camera-object">
                  <div className="stx-demo-camera-qr"><QrCode /></div>
                </div>
                <div className="stx-demo-focus"><span /><span /><span /><span /></div>
                <span className="stx-demo-scan-beam" />
                <span className="stx-demo-scan-pulse" />
              </div>
            </div>
          </div>
          <div className="stx-demo-phone-hand" />
        </div>

        <span className="stx-demo-scan-success"><ShieldCheck /></span>
      </div>
    </div>
  )
}
function Messages() { return <Shell title="메시지" active="messages"><Head eyebrow="SafeTag 연결" title="메시지" description="개인 연락처를 공개하지 않고 메시지를 전달합니다." /><section className="stx-demo-card stx-demo-conversation"><header><span className="stx-demo-avatar">발</span><div><strong>발견자 · 검정 백팩</strong><small>SafeTag 안전 연결</small></div><b>연결됨</b></header><div className="stx-demo-chat"><p>물건을 발견했습니다.</p><p className="owner">SafeTag를 통해 연락을 시작했습니다.</p></div><div className="stx-demo-message-input">메시지를 입력하세요 <ArrowRight /></div></section></Shell> }
function Dashboard() { return <Shell title="대시보드" active="home"><Head title="안녕하세요, SafeTag 사용자님" description="내 물건과 QR 상태를 한눈에 확인하세요." /><div className="stx-demo-stat-grid"><div className="stx-demo-card"><small>등록한 물건</small><strong>5</strong><span>모두 보호 중</span></div><div className="stx-demo-card"><small>QR 스캔</small><strong>12</strong><span>최근 30일</span></div><div className="stx-demo-card"><small>새 메시지</small><strong>1</strong><span>확인 필요</span></div></div><section className="stx-demo-card stx-demo-activity"><div className="stx-demo-card-head"><strong>최근 활동</strong><small>전체 보기</small></div><p><QrCode />검정 백팩 QR이 스캔되었습니다.<time>오늘</time></p><p><MessageSquare />발견자 메시지가 도착했습니다.<time>어제</time></p></section></Shell> }
function Screen({ step }: { step: number }) { return [<Register />, <Items />, <Scan />, <Messages />][step] ?? <Register /> }
function Header({ locale }: { locale: Locale; setLocale: (next: Locale) => void }) { const ko = locale === "ko"; return <div className="stx-header" role="banner"><div className="stx-header-inner"><a href="#top" className="stx-logo" aria-label="SafeTag 홈"><img src="/safetag-logo.png" alt=""  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/><span>SafeTag</span></a><a className="stx-header-login" href={ROUTES.login}>{ko ? "로그인" : "Log in"}<ArrowRight /></a></div></div> }
function HeroBrandVisual({ locale }: { locale: Locale }) {
  const ko = locale === "ko"
  return (
    <div className="stx-hero-brand">
      <div className="stx-hero-brand-watermark">SAFETAG</div>
      <div className="stx-hero-brand-card">
        <div className="stx-hero-brand-card-top">
          <img src="/safetag-logo.png" alt=""  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/>
          <span>ONE QR / A WAY BACK</span>
        </div>
        <div className="stx-hero-brand-qr"><QrCode /></div>
        <div className="stx-hero-brand-card-bottom">
          <strong>SafeTag</strong>
          <span>{ko ? "잃어버린 물건과 주인을 연결합니다." : "Connecting lost things and their owners."}</span>
        </div>
      </div>
      <div className="stx-hero-brand-signal">
        <span /><span /><span />
        <div><ShieldCheck /><b>{ko ? "발견자와 연결" : "Finder connected"}</b></div>
      </div>
      <a className="stx-hero-scroll" href="#story">
        <span>{ko ? "스크롤해서 연결 과정을 확인하세요" : "SCROLL TO SEE HOW IT CONNECTS"}</span>
        <ArrowDown />
      </a>
    </div>
  )
}
function Hero({ locale }: { locale: Locale }) { const ko = locale === "ko"; return <section className="stx-hero" id="top"><div className="stx-hero-copy"><span className="stx-eyebrow">{ko ? "QR 분실물 안심 연결 서비스" : "QR lost-and-found connection"}</span><h1>{ko ? <>잃어버린 물건,<br /><em>QR로 다시 찾으세요.</em></> : <>Lost things,<br /><em>connected again.</em></>}</h1><p>{ko ? "SafeTag QR을 물건에 붙여두면 발견자가 스캔해 주인에게 바로 연락할 수 있습니다." : "SafeTag connects a lost item and its finder with one QR."}</p><div className="stx-hero-actions"><a className="stx-button stx-button-dark" href={ROUTES.login}>{ko ? "내 물건 등록하기" : "Register an item"}<ArrowRight /></a><a className="stx-link-button" href="#story">{ko ? "어떻게 작동하나요" : "How it works"}<ArrowDown /></a></div></div><div className="stx-hero-product"><HeroBrandVisual locale={locale} /></div></section> }
function Story({ locale }: { locale: Locale }) {
  const ko = locale === "ko"
  const [active, setActive] = useState(0)
  const ref = useRef<HTMLElement | null>(null)
  const data = ko
    ? [
        ["먼저, 물건을 등록하세요.", "물건 이름을 입력하고 QR 태그를 연결하면 준비가 끝납니다."],
        ["내 물건을 한곳에서 관리하세요.", "등록한 물건과 QR 상태를 한눈에 확인하고 관리할 수 있습니다."],
        ["QR 하나면 발견자와 연결됩니다.", "발견자는 별도 앱 없이 QR을 스캔해 바로 연결을 시작합니다."],
        ["발견자와 안전하게 연락하세요.", "발견자와 주인은 SafeTag 안에서 안전하게 메시지를 주고받습니다."],
      ]
    : [
        ["Register your item first.", "Add the item and connect its QR tag."],
        ["Manage every item in one place.", "See your items and QR status at a glance."],
        ["One QR starts the connection.", "Finders can scan and continue on the web."],
        ["Connect safely with the finder.", "Message safely with the finder inside SafeTag."],
      ]

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let frame = 0

    const update = () => {
      frame = 0
      const rect = el.getBoundingClientRect()
      const top = rect.top + window.scrollY
      const range = Math.max(1, el.offsetHeight - window.innerHeight)
      const progress = Math.max(0, Math.min(0.999999, (window.scrollY - top) / range))
      const next = Math.min(3, Math.floor(progress * 4))
      setActive((current) => current === next ? current : next)
    }

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }

    update()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
    }
  }, [])

  return (
    <section className="stx-story" id="story" ref={ref}>
      <div className="stx-story-sticky">
        <div className="stx-story-heading">
          <span className="stx-eyebrow">{ko ? "사용 방법" : "HOW IT WORKS"}</span>
          <h2>{ko ? <>QR 하나로,<br /><em>잃어버린 물건과 주인을 연결합니다.</em></> : <>One QR.<br /><em>A way back.</em></>}</h2>
        </div>

        <div className="stx-story-main">
          <div className="stx-story-copy">
            <span>0{active + 1} / 04</span>
            <h3>{data[active][0]}</h3>
            <p>{data[active][1]}</p>
            <div className="stx-story-dots">
              {data.map((_, i) => (
                <button
                  key={i}
                  className={active === i ? "active" : ""}
                  onClick={() => {
                    const section = ref.current
                    if (!section) return
                    const sectionTop = section.getBoundingClientRect().top + window.scrollY
                    const scrollRange = Math.max(1, section.offsetHeight - window.innerHeight)
                    window.scrollTo({ top: sectionTop + scrollRange * ((i + 0.5) / 4), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
                  }}
                  aria-label={`스토리 ${i + 1}`}
                  aria-current={active === i ? "step" : undefined}
                />
              ))}
            </div>
          </div>
          <div className="stx-story-stage">
            <div className="stx-story-screen-frame" key={active}>
              <Screen step={active} />
            </div>
            <div className="stx-story-progress"><span style={{ width: `${(active + 1) * 25}%` }} /></div>
          </div>
        </div>
      </div>
    </section>
  )
}
function FAQ({ locale }: { locale: Locale }) { const ko = locale === "ko"; const faqs = ko ? [["개인정보가 QR에 노출되나요?", "아니요. QR 자체에 전화번호나 이메일을 적는 방식이 아닙니다."], ["발견자가 앱을 설치해야 하나요?", "아니요. 휴대폰 카메라로 QR을 스캔해 웹에서 진행합니다."], ["어떤 물건에 사용할 수 있나요?", "가방, 지갑, 노트북, 우산 등 QR을 붙일 수 있는 물건에 사용할 수 있습니다."], ["서비스 이용은 무료인가요?", "물건 등록과 관리 등 기본 서비스는 무료입니다."]] : [["Is personal information printed on the QR?", "No. Your phone number or email is not printed on the QR itself."], ["Does the finder need an app?", "No. They can scan with a phone camera and continue on the web."], ["What can I use SafeTag on?", "Bags, wallets, laptops, umbrellas, and most items where a QR can be attached."], ["Is the service free?", "Core item registration and management are free."]]; const [open, setOpen] = useState(0); return <section className="stx-faq" id="faq"><div className="stx-faq-heading"><span className="stx-eyebrow">FAQ</span><h2>{ko ? <>궁금한 건<br /><em>여기에서.</em></> : <>Questions?<br /><em>Start here.</em></>}</h2></div><div className="stx-faq-list">{faqs.map(([q, a], i) => <article key={q} className={open === i ? "open" : ""}><button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}><span>{q}</span><b>{open === i ? "−" : "+"}</b></button>{open === i && <p>{a}</p>}</article>)}</div></section> }
export default function LandingV3({ locale, setLocale }: { locale: Locale; setLocale: (next: Locale) => void }) { return <div className="stx-landing" id="top"><Header locale={locale} setLocale={setLocale} /><main><Hero locale={locale} /><Story locale={locale} /><FAQ locale={locale} /><section className="stx-final"><div className="stx-final-inner"><span className="stx-eyebrow">SAFE TAG</span><h2>{locale === "ko" ? <>소중한 물건에<br /><em>SafeTag를 붙여보세요.</em></> : <>Before it gets lost,<br /><em>SafeTag.</em></>}</h2><p>{locale === "ko" ? "잃어버린 뒤가 아니라, 잃어버리기 전에 준비하세요." : "Give your things a way back with one QR."}</p><div className="stx-final-actions"><a className="stx-button stx-button-light" href={ROUTES.login}>{locale === "ko" ? "내 물건 등록하기" : "Register an item"}<ArrowRight /></a><a className="stx-final-secondary" href={ROUTES.order}>{locale === "ko" ? "QR 태그 구매하기" : "Buy a QR tag"}<ArrowRight /></a></div></div></section></main><footer className="stx-footer"><div><a href="#top" className="stx-logo"><img src="/safetag-logo.png" alt=""  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/><span>SafeTag</span></a><p>{locale === "ko" ? "QR 하나로 잃어버린 물건과 주인을 연결합니다." : "One QR. A way back."}</p></div><div className="stx-footer-links"><a href={ROUTES.help}>Help</a><a href={ROUTES.privacy}>Privacy</a><a href={ROUTES.terms}>Terms</a></div><small>© 2026 SafeTag</small></footer></div> }
