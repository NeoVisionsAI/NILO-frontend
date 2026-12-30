import { useEffect, useRef, useState } from 'react'
import { drawSmoothWaveform } from '@/lib/audio-waveform'
import { connectMicAnalyser, sampleMicLevel } from '@/lib/mic-analyser'
import './MicInputWaveform.css'

const HISTORY_LEN = 120

interface MicInputWaveformProps {
  deviceId: string
  /** Muestra nivel en vivo (previsualización o grabación). */
  active: boolean
  /** Stream de grabación del padre; si no hay, se abre previsualización del micrófono. */
  captureStream?: MediaStream | null
  recording?: boolean
  className?: string
}

export function MicInputWaveform({
  deviceId,
  active,
  captureStream = null,
  recording = false,
  className,
}: MicInputWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const peaksRef = useRef<number[]>(Array.from({ length: HISTORY_LEN }, () => 0.04))
  const rafRef = useRef(0)
  const [layoutTick, setLayoutTick] = useState(0)

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = canvas?.parentElement
    if (!wrap) return
    const ro = new ResizeObserver(() => setLayoutTick((n) => n + 1))
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (!active) {
      peaksRef.current = Array.from({ length: HISTORY_LEN }, () => 0.04)
      return undefined
    }

    let cancelled = false
    let previewStream: MediaStream | null = null
    let audioCtx: AudioContext | null = null
    let analyser: AnalyserNode | null = null

    const ownsPreview = !captureStream

    void (async () => {
      try {
        const stream =
          captureStream ??
          (await navigator.mediaDevices.getUserMedia({
            audio: deviceId ? { deviceId: { exact: deviceId } } : true,
          }))
        if (cancelled) {
          if (ownsPreview) stream.getTracks().forEach((t) => t.stop())
          return
        }
        previewStream = ownsPreview ? stream : null
        audioCtx = new AudioContext()
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume()
        }
        analyser = connectMicAnalyser(audioCtx, stream)

        const tick = () => {
          if (cancelled || !analyser) return
          const level = sampleMicLevel(analyser)
          const next = peaksRef.current.slice(1)
          next.push(Math.max(0.05, level))
          peaksRef.current = next
          rafRef.current = requestAnimationFrame(tick)
        }
        rafRef.current = requestAnimationFrame(tick)
      } catch {
        /* permiso o dispositivo; el padre ya muestra toast si aplica */
      }
    })()

    return () => {
      cancelled = true
      cancelAnimationFrame(rafRef.current)
      previewStream?.getTracks().forEach((t) => t.stop())
      void audioCtx?.close()
    }
  }, [active, captureStream, deviceId])

  useEffect(() => {
    if (!active) return
    let frame = 0
    const drawLoop = () => {
      const canvas = canvasRef.current
      if (canvas) {
        const peaks = peaksRef.current
        const dpr = window.devicePixelRatio || 1
        const w = canvas.clientWidth
        const h = canvas.clientHeight
        if (w > 0 && h > 0) {
          canvas.width = Math.floor(w * dpr)
          canvas.height = Math.floor(h * dpr)
          const ctx = canvas.getContext('2d')
          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.clearRect(0, 0, w, h)
            const mid = h / 2
            const grad = ctx.createLinearGradient(0, 0, 0, h)
            if (recording) {
              grad.addColorStop(0, 'rgba(220, 38, 38, 0.85)')
              grad.addColorStop(0.45, 'rgba(248, 113, 113, 0.35)')
              grad.addColorStop(0.55, 'rgba(248, 113, 113, 0.35)')
              grad.addColorStop(1, 'rgba(220, 38, 38, 0.85)')
            } else {
              grad.addColorStop(0, 'rgba(37, 99, 235, 0.82)')
              grad.addColorStop(0.45, 'rgba(59, 130, 246, 0.32)')
              grad.addColorStop(0.55, 'rgba(59, 130, 246, 0.32)')
              grad.addColorStop(1, 'rgba(37, 99, 235, 0.82)')
            }
            drawSmoothWaveform(ctx, peaks, w, h, grad)
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)'
            ctx.lineWidth = 1
            ctx.beginPath()
            ctx.moveTo(0, mid)
            ctx.lineTo(w, mid)
            ctx.stroke()
          }
        }
      }
      frame = requestAnimationFrame(drawLoop)
    }
    frame = requestAnimationFrame(drawLoop)
    return () => cancelAnimationFrame(frame)
  }, [active, recording, layoutTick])

  if (!active) return null

  return (
    <div
      className={`nilo-mic-wave${recording ? ' nilo-mic-wave--rec' : ''}${className ? ` ${className}` : ''}`}
    >
      <p className="nilo-mic-wave__label">
        {recording ? 'Entrada durante la grabación' : 'Previsualización del micrófono — di «probando» para comprobar'}
      </p>
      <canvas
        ref={canvasRef}
        className="nilo-mic-wave__canvas"
        aria-hidden
        role="img"
        aria-label={recording ? 'Onda de la grabación en curso' : 'Onda de previsualización del micrófono'}
      />
    </div>
  )
}