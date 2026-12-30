import { useEffect, useRef, useState } from 'react'
import {
  AUDIO_WAVE_PLACEHOLDER_PEAKS,
  computeWaveformPeaks,
  drawSmoothWaveform,
} from '@/lib/audio-waveform'
import './StaticAudioWaveform.css'

interface StaticAudioWaveformProps {
  url: string
  className?: string
}

/** Silueta del fichero grabado (tras subir o en reproducción). */
export function StaticAudioWaveform({ url, className }: StaticAudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [peaks, setPeaks] = useState<number[] | null>(null)
  const [layoutTick, setLayoutTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    setPeaks(null)
    void computeWaveformPeaks(url)
      .then((p) => {
        if (!cancelled) setPeaks(p)
      })
      .catch(() => {
        if (!cancelled) setPeaks(null)
      })
    return () => {
      cancelled = true
    }
  }, [url])

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = canvas?.parentElement
    if (!wrap) return
    const ro = new ResizeObserver(() => setLayoutTick((n) => n + 1))
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const data = peaks ?? AUDIO_WAVE_PLACEHOLDER_PEAKS
    const pending = peaks == null
    const dpr = window.devicePixelRatio || 1
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (w <= 0 || h <= 0) return
    canvas.width = Math.floor(w * dpr)
    canvas.height = Math.floor(h * dpr)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const grad = ctx.createLinearGradient(0, 0, 0, h)
    const alpha = pending ? 0.35 : 0.92
    grad.addColorStop(0, `rgba(37, 99, 235, ${alpha})`)
    grad.addColorStop(0.5, `rgba(59, 130, 246, ${alpha * 0.4})`)
    grad.addColorStop(1, `rgba(37, 99, 235, ${alpha})`)
    drawSmoothWaveform(ctx, data, w, h, grad)
    canvas.classList.toggle('nilo-static-wave--pending', pending)
  }, [peaks, layoutTick])

  return (
    <div className={className ? `nilo-static-wave ${className}` : 'nilo-static-wave'}>
      <canvas ref={canvasRef} className="nilo-static-wave__canvas" aria-hidden />
    </div>
  )
}