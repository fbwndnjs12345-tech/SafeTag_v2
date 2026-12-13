import { useEffect, useRef } from 'react'
import type { Locale } from '../content/landing-copy'
import { copy } from '../content/landing-copy'
import { ROUTES } from '../content/story-timeline'

export function HeroIntro({ locale }: { locale: Locale }) {
  const t = copy[locale]
  const ko = locale === 'ko'
  const stageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const finePointer = window.matchMedia('(pointer:fine)')
    if (!finePointer.matches) return

    let raf = 0
    let px = 0.5
    let py = 0.5
    let sx = 0.5
    let sy = 0.5

    const render = () => {
      sx += (px - sx) * 0.075
      sy += (py - sy) * 0.075
      stage.style.setProperty('--hero-mx', sx.toFixed(4))
      stage.style.setProperty('--hero-my', sy.toFixed(4))
      raf = requestAnimationFrame(render)
    }

    const onMove = (event: PointerEvent) => {
      const rect = stage.getBoundingClientRect()
      px = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
      py = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
    }
    const onLeave = () => { px = 0.5; py = 0.5 }

    stage.addEventListener('pointermove', onMove, { passive: true })
    stage.addEventListener('pointerleave', onLeave, { passive: true })
    raf = requestAnimationFrame(render)

    return () => {
      stage.removeEventListener('pointermove', onMove)
      stage.removeEventListener('pointerleave', onLeave)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <section className="st-hero" aria-labelledby="safetag-hero-title" ref={stageRef}>
      <div className="st-hero-grid" aria-hidden="true" />
      <div className="st-hero-glow" aria-hidden="true" />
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

      <div className="st-hero-product" aria-label={ko ? 'SafeTag QR 3D 제품 미리보기' : 'SafeTag QR 3D product preview'}>
        <div className="st-hero-ambient" aria-hidden="true" />
        <div className="st-hero-orbit st-hero-orbit-one" aria-hidden="true" />
        <div className="st-hero-orbit st-hero-orbit-two" aria-hidden="true" />
        <div className="st-hero-scene">
          <div className="st-hero-shadow" aria-hidden="true" />
          <div className="st-hero-card-depth" aria-hidden="true" />
          <div className="st-hero-tag-card">
            <div className="st-hero-tag-edge" aria-hidden="true" />
            <div className="st-hero-tag-top"><span>SAFETAG</span><span>01</span></div>
            <div className="st-hero-qr"><img src="/assets/safetag-qr.svg" alt=""  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/></div>
            <div className="st-hero-scan-beam" aria-hidden="true" />
            <div className="st-hero-tag-bottom"><strong>{ko ? '스캔하면 연결됩니다' : 'Scan to reconnect'}</strong><span>SafeTag QR</span></div>
          </div>
          <div className="st-hero-link-line" aria-hidden="true"><i /><b /><i /></div>
          <div className="st-hero-status st-hero-status-item"><span className="st-status-dot" /><small>{ko ? '내 물건' : 'MY ITEM'}</small><strong>{ko ? '안전하게 등록됨' : 'REGISTERED'}</strong></div>
          <div className="st-hero-status st-hero-status-scan"><span className="st-status-icon">⌁</span><small>{ko ? '발견자가 스캔' : 'FINDER SCANS'}</small><strong>{ko ? '연결 요청' : 'CONNECT'}</strong></div>
          <div className="st-hero-status st-hero-status-owner"><span className="st-status-dot is-live" /><small>{ko ? '소유자 알림' : 'OWNER ALERT'}</small><strong>{ko ? '연결 완료' : 'CONNECTED'}</strong></div>
        </div>
        <div className="st-hero-scroll" aria-hidden="true"><span>{t.scroll}</span><i /></div>
      </div>
    </section>
  )
}
