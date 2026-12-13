import { useEffect, useRef } from 'react'
import { copy, type Locale } from '../content/landing-copy'
import { SCENES } from '../content/story-timeline'
import { useScrollTimeline } from '../hooks/useScrollTimeline'
import { ConnectionGraph, QrSticker, ScanPhone } from './Visuals'

function SceneVisual({ sceneId, locale, active }: { sceneId: string; locale: Locale; active: boolean }) {
  if (sceneId === 'tag') return <QrSticker locale={locale} enabled={active} />
  if (sceneId === 'scan') return <ScanPhone locale={locale} />
  if (sceneId === 'connect' || sceneId === 'owner') return <ConnectionGraph locale={locale} />
  return null
}

export function StoryStage({ locale, reducedMotion }: { locale: Locale; reducedMotion: boolean }) {
  const stageRef = useRef<HTMLDivElement>(null)
  const { activeScene, layerRefs } = useScrollTimeline(stageRef, reducedMotion)
  const t = copy[locale]
  const active = SCENES[activeScene]
  useEffect(() => { stageRef.current?.style.setProperty('--story-ready', '1') }, [])
  return (
    <section className="st-story" ref={stageRef} aria-label={t.storyAria}>
      <div className="st-story-sticky">
        <div className="st-story-vignette" aria-hidden="true" />
        <div className="st-story-media" aria-hidden="true"><div className="st-story-media-ring" /><img src="/assets/landing/safetag-hero.svg" alt=""  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/></div>
        <div className="st-grain" aria-hidden="true" />
        <div className="st-story-meta"><span>SAFETAG / 2026</span><i className="st-meta-line" /><span>{active.label}</span></div>
        <div className="st-story-progress" role="progressbar" aria-label={t.stages} aria-valuemin={0} aria-valuemax={10} aria-valuenow={activeScene + 1}>
          {SCENES.map((scene, index) => <span key={scene.id} className={`st-progress-dot ${index <= activeScene ? 'is-active' : ''}`} />)}
        </div>
        <div className="st-scene-stack">
          {SCENES.map((scene, index) => (
            <div
              className={`st-scene ${scene.className} ${index === activeScene ? 'is-current' : ''}`}
              key={scene.id}
              ref={(element) => { layerRefs.current[scene.id] = element }}
              data-scene={scene.id}
              aria-hidden={reducedMotion ? false : index !== activeScene}
            >
              {scene.image && <img className="st-scene-image" src={scene.image} alt="" loading={index  onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}> 1 ? 'lazy' : 'eager'} />}
              <div className="st-scene-wash" aria-hidden="true" />
              <div className="st-scene-copy">
                {scene.eyebrow && <span className="st-scene-eyebrow">{scene.eyebrow[locale]}</span>}
                <h2>{scene.title[locale].split('\n').map((line) => <span key={line}>{line}</span>)}</h2>
                {scene.id === 'tag' && <span className="st-scene-note">{t.product}</span>}
              </div>
              <SceneVisual sceneId={scene.id} locale={locale} active={index === activeScene} />
            </div>
          ))}
        </div>
        <div className="st-bottom-caption">{activeScene < 9 ? 'SCROLL / STORY' : 'SAFETAG / THE WAY BACK'}</div>
      </div>
    </section>
  )
}
