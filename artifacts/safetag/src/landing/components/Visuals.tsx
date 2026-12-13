import type { Locale } from '../content/landing-copy'

export function SafeTagLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`st-brand ${compact ? 'st-brand-compact' : ''}`}>
      <span className="st-brand-tile"><img src="/safetag-logo.png" alt=""  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/></span>
      <span className="st-brand-name">SafeTag</span>
    </span>
  )
}

export function QrSticker({ enabled = true, locale = 'ko' }: { enabled?: boolean; locale?: Locale }) {
  return (
    <div
      className="st-qr-sticker"
      role="img"
      aria-hidden={!enabled}
      aria-label={locale === 'ko' ? '물건에 부착되는 SafeTag QR' : 'SafeTag QR attached to the item'}
    >
      <span className="st-qr-frame">
        <img src="/assets/safetag-qr.svg" alt=""  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/>
      </span>
      <span className="st-qr-wordmark">SAFETAG</span>
    </div>
  )
}

export function ScanPhone({ locale = 'ko' }: { locale?: Locale }) {
  return (
    <div className="st-phone" aria-label={locale === 'ko' ? 'SafeTag QR 스캔 화면' : 'SafeTag QR scan screen'}>
      <div className="st-phone-notch" />
      <div className="st-phone-screen">
        <div className="st-camera-top"><span>9:41</span><span>● ᵔ</span></div>
        <div className="st-camera-view">
          <div className="st-camera-crosshair st-camera-crosshair-tl" /><div className="st-camera-crosshair st-camera-crosshair-tr" />
          <div className="st-camera-crosshair st-camera-crosshair-bl" /><div className="st-camera-crosshair st-camera-crosshair-br" />
          <img src="/assets/safetag-qr.svg" alt="" className="st-camera-qr"  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/>
          <span className="st-scan-line" />
          <span className="st-camera-label">{locale === 'ko' ? 'QR 인식 완료' : 'QR detected'}</span>
        </div>
        <div className="st-scan-result is-detected"><span className="st-result-dot" /><span>{locale === 'ko' ? 'SafeTag · 연결 중...' : 'SafeTag · Connecting...'}</span></div>
      </div>
    </div>
  )
}

export function ConnectionGraph({ locale = 'ko' }: { locale?: Locale }) {
  const labels = locale === 'ko' ? ['물건', 'SafeTag', '주인'] : ['ITEM', 'SAFETAG', 'OWNER']
  return (
    <div className="st-connection-graph" aria-label={locale === 'ko' ? '물건, SafeTag, 주인 연결 구조' : 'Item, SafeTag, Owner connection'}>
      <svg className="st-connection-lines" viewBox="0 0 900 150" role="img" aria-hidden="true">
        <path className="st-connection-path st-path-one" d="M120 75 C260 75 290 75 410 75" />
        <path className="st-connection-path st-path-two" d="M490 75 C610 75 640 75 780 75" />
      </svg>
      <div className="st-graph-node st-graph-item"><span className="st-node-kicker">{locale === 'ko' ? '물건' : 'OBJECT'}</span><strong>{labels[0]}</strong></div>
      <div className="st-graph-node st-graph-core"><span className="st-node-kicker">{locale === 'ko' ? '연결' : 'THE LINK'}</span><strong>{labels[1]}</strong></div>
      <div className="st-graph-node st-graph-owner"><span className="st-node-kicker">{locale === 'ko' ? '사람' : 'THE PERSON'}</span><strong>{labels[2]}</strong></div>
    </div>
  )
}
