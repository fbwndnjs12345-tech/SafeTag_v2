import type { Locale } from '../content/landing-copy'
import { copy } from '../content/landing-copy'
import { ROUTES } from '../content/story-timeline'

export function HeroIntro({ locale }: { locale: Locale }) {
  const t = copy[locale]
  const ko = locale === 'ko'
  return (
    <section className="st-hero" aria-labelledby="safetag-hero-title">
      <div className="st-hero-glow" aria-hidden="true" />
      <div className="st-hero-grid" aria-hidden="true" />
      <div className="st-hero-copy">
        <span className="st-hero-kicker">{ko ? 'QR 기반 분실물 연결 서비스' : 'QR-powered lost & found'}</span>
        <h1 id="safetag-hero-title">
          {ko ? <>잃어버려도,<br /><em>다시 만날 수 있도록.</em></> : <>Lost doesn’t have to<br /><em>mean gone.</em></>}
        </h1>
        <p>{ko ? '물건에 SafeTag QR 하나만 붙여두세요. 누군가 발견하면 스캔 한 번으로 주인에게 연결됩니다.' : 'Attach one SafeTag QR. When someone finds your item, one scan helps connect it back to you.'}</p>
        <div className="st-hero-actions">
          <a className="st-button st-button-primary" href={ROUTES.login}>{ko ? '무료로 시작하기' : 'Get started'} <span>↗</span></a>
          <a className="st-hero-text-link" href="#how-it-works">{ko ? '어떻게 작동하나요?' : 'How it works'} <span>↓</span></a>
        </div>
        <div className="st-hero-proof">
          <span><i /> {ko ? '가입 후 바로 등록' : 'Ready in minutes'}</span>
          <span><i /> {ko ? '연락처는 안전하게 보호' : 'Private by design'}</span>
        </div>
      </div>
      <div className="st-hero-product" aria-label={ko ? 'SafeTag QR 제품 예시' : 'SafeTag QR product preview'}>
        <div className="st-hero-orbit st-hero-orbit-one" aria-hidden="true" />
        <div className="st-hero-orbit st-hero-orbit-two" aria-hidden="true" />
        <div className="st-hero-tag-card">
          <div className="st-hero-tag-top"><span>SAFETAG</span><span>01</span></div>
          <div className="st-hero-qr"><img src="/assets/safetag-qr.svg" alt="" /></div>
          <div className="st-hero-tag-bottom"><strong>{ko ? '스캔하면 연결됩니다' : 'Scan to reconnect'}</strong><span>SafeTag QR</span></div>
        </div>
        <div className="st-hero-float st-hero-float-item"><span>{ko ? '내 물건' : 'MY ITEM'}</span><strong>{ko ? '안전하게 등록' : 'Protected'}</strong></div>
        <div className="st-hero-float st-hero-float-scan"><span>{ko ? '발견자가 스캔' : 'FINDER SCANS'}</span><strong>✓ {ko ? '연결 요청' : 'CONNECT'}</strong></div>
        <div className="st-hero-scroll" aria-hidden="true"><span>{t.scroll}</span><i /></div>
      </div>
    </section>
  )
}