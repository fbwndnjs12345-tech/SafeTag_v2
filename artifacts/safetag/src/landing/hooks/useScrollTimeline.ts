import { useEffect, useRef, useState, type RefObject } from 'react'
import { SCENES } from '../content/story-timeline'

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))
const ease = (value: number) => value * value * (3 - 2 * value)
const easeOut = (value: number) => 1 - Math.pow(1 - clamp(value), 3)
const easeInOut = (value: number) => value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2

export function useScrollTimeline(stageRef: RefObject<HTMLElement | null>, reducedMotion: boolean) {
  const layerRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const [activeScene, setActiveScene] = useState(0)
  const activeRef = useRef(0)
  const target = useRef(0)
  const current = useRef(0)
  const velocity = useRef(0)
  const lastTime = useRef(0)
  const raf = useRef<number | null>(null)
  const ticking = useRef(false)

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const readTarget = () => {
      const rect = stage.getBoundingClientRect()
      const travel = Math.max(1, rect.height - window.innerHeight)
      target.current = clamp(-rect.top / travel)
      if (!ticking.current) { ticking.current = true; raf.current = requestAnimationFrame(update) }
    }
    const update = (time: number) => {
      const dt = Math.min(32, Math.max(8, time - (lastTime.current || time)))
      lastTime.current = time
      const delta = target.current - current.current
      if (reducedMotion) {
        current.current = target.current
        velocity.current = 0
      } else {
        // Critically damped-ish spring: scroll moves the destination, not the pixels.
        const stiffness = 0.095
        const damping = 0.72
        velocity.current += delta * stiffness * (dt / 16.67)
        velocity.current *= Math.pow(damping, dt / 16.67)
        current.current += velocity.current * (dt / 16.67)
        if (Math.abs(delta) < 0.0008 && Math.abs(velocity.current) < 0.00035) {
          current.current = target.current
          velocity.current = 0
        }
      }
      const p = current.current
      stage.style.setProperty('--st-progress', p.toFixed(4))
      let sceneIndex = SCENES.findIndex((scene, index) => p >= scene.start && (p < scene.end || index === SCENES.length - 1))
      if (sceneIndex < 0) sceneIndex = SCENES.length - 1
      if (sceneIndex !== activeRef.current) { activeRef.current = sceneIndex; setActiveScene(sceneIndex) }
      SCENES.forEach((scene, index) => {
        const layer = layerRefs.current[scene.id]
        if (!layer) return
        const span = Math.max(0.001, scene.end - scene.start)
        const rawLocal = clamp((p - scene.start) / span)
        const local = easeInOut(rawLocal)
        const inOpacity = easeOut(clamp(rawLocal / 0.20))
        const outOpacity = easeOut(clamp((1 - rawLocal) / 0.20))
        const opacity = index === 0 && p <= scene.start ? 1 : Math.min(inOpacity, outOpacity)
        const depth = easeInOut(rawLocal)
        const push = index % 2 === 0 ? 1 : -1
        layer.style.setProperty('--layer-opacity', opacity.toFixed(3))
        layer.style.setProperty('--layer-x', `${((1 - depth) * push * 2.2).toFixed(2)}%`)
        layer.style.setProperty('--layer-y', `${((1 - depth) * 2.5).toFixed(2)}%`)
        layer.style.setProperty('--layer-scale', (1.04 + depth * 0.06).toFixed(3))
        layer.style.setProperty('--layer-blur', `${((1 - opacity) * 8).toFixed(2)}px`)
        layer.style.setProperty('--scene-local', local.toFixed(4))
        layer.toggleAttribute('aria-hidden', reducedMotion ? false : opacity < 0.05)
      })
      if (Math.abs(target.current - current.current) > 0.0008 || Math.abs(velocity.current) > 0.00035) raf.current = requestAnimationFrame(update)
      else ticking.current = false
    }
    readTarget()
    window.addEventListener('scroll', readTarget, { passive: true })
    window.addEventListener('resize', readTarget)
    return () => {
      window.removeEventListener('scroll', readTarget)
      window.removeEventListener('resize', readTarget)
      if (raf.current) cancelAnimationFrame(raf.current)
    }
  }, [stageRef, reducedMotion])

  return { activeScene, layerRefs }
}
