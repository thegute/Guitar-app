// Gyroscope / Tilt Motion Control hook for Beat Maker:
// Tilt your phone or Fold left/right (gamma) and forward/back (beta) to sweep Filter, Echo, Reverb,
// Crush, or Gate live through PerformFx, with 1-tap Recenter ("hold neutral here") & smooth filtering.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { FxKind, PerformFx } from './fx'

export interface MotionFxState {
  active: boolean
  supported: boolean
  target: FxKind
  /** Normalized 0..1 tilt position for live HUD crosshair */
  pos: { x: number; y: number }
  status: string
  toggle: () => Promise<void>
  recenter: () => void
  setTarget: (k: FxKind) => void
  /** Manual drag override on the XY tilt pad (works on desktop/emulator too!) */
  setManual: (x: number, y: number, down: boolean) => void
}

export function useMotionFx(fx: PerformFx): MotionFxState {
  const [active, setActive] = useState(false)
  const [target, setTargetState] = useState<FxKind>('filter')
  const [pos, setPos] = useState({ x: 0.5, y: 0.5 })
  const [status, setStatus] = useState('')
  const baseRef = useRef<{ beta: number; gamma: number } | null>(null)
  const smoothRef = useRef({ x: 0.5, y: 0.5 })
  const targetRef = useRef<FxKind>(target)
  targetRef.current = target
  const supported = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window

  const recenter = useCallback(() => {
    baseRef.current = null
    smoothRef.current = { x: 0.5, y: 0.5 }
    setPos({ x: 0.5, y: 0.5 })
    setStatus('Centered — tilt to sweep')
  }, [])

  const setTarget = useCallback((k: FxKind) => {
    setTargetState(k)
    targetRef.current = k
    if (active) {
      fx.engage(k, smoothRef.current.x, smoothRef.current.y)
    }
  }, [active, fx])

  const toggle = useCallback(async () => {
    if (active) {
      setActive(false)
      fx.release()
      setPos({ x: 0.5, y: 0.5 })
      setStatus('')
      return
    }
    if (!supported) {
      setStatus('Tilt sensor unavailable — drag the pad instead')
      return
    }
    // iOS 13+ permission gate (harmless no-op on Android Chrome/WebView)
    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>
    }
    if (typeof DOE?.requestPermission === 'function') {
      try {
        const res = await DOE.requestPermission()
        if (res !== 'granted') {
          setStatus('Motion permission denied')
          return
        }
      } catch {
        setStatus('Motion permission blocked')
        return
      }
    }
    baseRef.current = null
    smoothRef.current = { x: 0.5, y: 0.5 }
    setActive(true)
    setStatus('Tilt phone to sculpt sound')
    fx.engage(targetRef.current, 0.5, 0.5)
  }, [active, fx, supported])

  useEffect(() => {
    if (!active || !supported) return
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return
      if (!baseRef.current) {
        baseRef.current = { beta: e.beta, gamma: e.gamma }
      }
      const dGamma = e.gamma - baseRef.current.gamma
      const dBeta = e.beta - baseRef.current.beta
      const rawX = Math.max(0, Math.min(1, 0.5 + dGamma / 42))
      const rawY = Math.max(0, Math.min(1, 0.5 - dBeta / 42))
      // Smooth jitter while keeping sweeps responsive
      const sx = smoothRef.current.x + (rawX - smoothRef.current.x) * 0.28
      const sy = smoothRef.current.y + (rawY - smoothRef.current.y) * 0.28
      smoothRef.current = { x: sx, y: sy }
      setPos({ x: sx, y: sy })
      if (fx.kind !== targetRef.current) fx.engage(targetRef.current, sx, sy)
      else fx.move(sx, sy)
    }
    window.addEventListener('deviceorientation', onOrient, true)
    return () => {
      window.removeEventListener('deviceorientation', onOrient, true)
      fx.release()
    }
  }, [active, supported, fx])

  const setManual = useCallback((x: number, y: number, down: boolean) => {
    const cx = Math.max(0, Math.min(1, x))
    const cy = Math.max(0, Math.min(1, y))
    if (!down) {
      if (!active) fx.release()
      setPos({ x: 0.5, y: 0.5 })
      return
    }
    smoothRef.current = { x: cx, y: cy }
    setPos({ x: cx, y: cy })
    if (fx.kind !== targetRef.current) fx.engage(targetRef.current, cx, cy)
    else fx.move(cx, cy)
  }, [active, fx])

  return { active, supported, target, pos, status, toggle, recenter, setTarget, setManual }
}
