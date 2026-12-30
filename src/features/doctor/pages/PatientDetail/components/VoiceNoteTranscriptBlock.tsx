import { useCallback, useEffect, useRef, useState } from 'react'
import { MaterialIcon } from '@/components/ui/MaterialIcon'
import { toast } from '@/lib/toast'
import {
  followVoiceTranscriptionAfterUpload,
  normalizeTranscriptionStatus,
  retryVoiceTranscription,
  TRANSCRIPTION_FAILED_USER_MESSAGE,
  TRANSCRIPTION_TIMEOUT_USER_MESSAGE,
  transcriptionStatusLabel,
  VoiceTranscriptionError,
  waitForVoiceTranscription,
} from '@/lib/voice-note-transcription'
import { audioRecordingService } from '@/services/audio-recording.service'
import { ApiError } from '@/services/api'
import type { AudioRecording } from '@/types/monitoring-session'
import './VoiceNoteTranscriptBlock.css'

interface VoiceNoteTranscriptBlockProps {
  clip: AudioRecording
  /** Permite editar y PATCH manual (módulo nota de audio). */
  editable?: boolean
  /** Tras upload sin AUTO_TRANSCRIBE: dispara POST async una vez si status `none`. */
  autoStartTranscription?: boolean
  onClipChange?: (clip: AudioRecording) => void
  /** Texto multilínea en explorar; una línea en listados compactos. */
  compact?: boolean
}

export function VoiceNoteTranscriptBlock({
  clip,
  editable = false,
  autoStartTranscription = false,
  onClipChange,
  compact = false,
}: VoiceNoteTranscriptBlockProps) {
  const [localBusy, setLocalBusy] = useState(false)
  const [pollTimedOut, setPollTimedOut] = useState(false)
  const [draft, setDraft] = useState(clip.transcription ?? '')
  const [saving, setSaving] = useState(false)
  const pollGenRef = useRef(0)

  useEffect(() => {
    setDraft(clip.transcription ?? '')
  }, [clip.id, clip.transcription])

  const status = normalizeTranscriptionStatus(clip.transcription_status)
  const hasText = Boolean(clip.transcription?.trim())
  const showTimeout = pollTimedOut
  const showFailed = status === 'failed' && !showTimeout
  const pending =
    !showTimeout && !showFailed && (localBusy || status === 'pending')
  const showGenerate =
    !pending &&
    !showTimeout &&
    (status === 'none' || showFailed || (!hasText && status !== 'done'))

  const mergeClip = useCallback(
    (next: AudioRecording) => {
      onClipChange?.(next)
      if (next.transcription != null) setDraft(next.transcription)
    },
    [onClipChange],
  )

  const runTranscribeRef = useRef<(force?: boolean) => Promise<void>>(async () => {})

  useEffect(() => {
    if (!onClipChange) return undefined
    if (status !== 'pending') return undefined
    if (pollTimedOut) return undefined

    const generation = pollGenRef.current + 1
    pollGenRef.current = generation
    const ac = new AbortController()

    void (async () => {
      setLocalBusy(true)
      try {
        const updated = await waitForVoiceTranscription(clip.id, {
          onTick: mergeClip,
          signal: ac.signal,
        })
        if (pollGenRef.current === generation) mergeClip(updated)
      } catch (err) {
        if (pollGenRef.current !== generation || ac.signal.aborted) return
        if (err instanceof VoiceTranscriptionError) {
          if (err.clip) mergeClip(err.clip)
          if (err.code === 'TRANSCRIPTION_TIMEOUT') setPollTimedOut(true)
        }
      } finally {
        if (pollGenRef.current === generation) setLocalBusy(false)
      }
    })()

    return () => {
      ac.abort()
    }
  }, [clip.id, mergeClip, onClipChange, pollTimedOut, status])

  useEffect(() => {
    if (!autoStartTranscription || !onClipChange) return
    if (status !== 'none') return
    void runTranscribeRef.current(false)
  }, [autoStartTranscription, clip.id, onClipChange, status])

  async function runTranscribe(force = false) {
    pollGenRef.current += 1
    setPollTimedOut(false)
    setLocalBusy(true)
    try {
      const opts = { onTick: mergeClip }
      let updated: AudioRecording
      if (force) {
        updated = await retryVoiceTranscription(clip.id, opts)
      } else if (status === 'none') {
        updated = await followVoiceTranscriptionAfterUpload(clip.id, opts)
      } else if (status === 'pending') {
        updated = await waitForVoiceTranscription(clip.id, opts)
      } else {
        updated = await followVoiceTranscriptionAfterUpload(clip.id, opts)
      }
      mergeClip(updated)
      const nextStatus = normalizeTranscriptionStatus(updated.transcription_status)
      if (nextStatus === 'done') {
        toast.success('Transcripción lista.')
      }
    } catch (err) {
      if (err instanceof VoiceTranscriptionError) {
        if (err.clip) mergeClip(err.clip)
        if (err.code === 'TRANSCRIPTION_TIMEOUT') {
          setPollTimedOut(true)
        } else if (err.code === 'TRANSCRIPTION_FAILED') {
          /* mensaje en UI */
        } else {
          toast.error(err.message)
        }
      } else if (err instanceof ApiError) {
        const msg =
          err.status === 503 ? TRANSCRIPTION_FAILED_USER_MESSAGE : err.message
        toast.error(msg || 'Error al solicitar la transcripción.')
        try {
          mergeClip(await audioRecordingService.get(clip.id))
        } catch {
          /* estado desconocido */
        }
      } else {
        toast.error('Error al solicitar la transcripción.')
      }
    } finally {
      setLocalBusy(false)
    }
  }

  runTranscribeRef.current = runTranscribe

  async function saveManual() {
    const text = draft.trim()
    if (!text) {
      toast.info('Escribe el texto de la transcripción.')
      return
    }
    setSaving(true)
    try {
      const updated = await audioRecordingService.updateTranscription(clip.id, text, 'done')
      mergeClip(updated)
      toast.success('Transcripción guardada.')
    } catch {
      toast.error('No se pudo guardar la transcripción.')
    } finally {
      setSaving(false)
    }
  }

  const retryLabel = 'Reintentar'

  if (compact && !editable) {
    if (pending) {
      return (
        <p className="nilo-vtrans nilo-vtrans--compact" aria-live="polite">
          <MaterialIcon name="progress_activity" size={14} className="nilo-vtrans__spin" />
          Transcribiendo…
        </p>
      )
    }
    if (showTimeout) {
      return (
        <div className="nilo-vtrans nilo-vtrans--compact nilo-vtrans--row">
          <span className="nilo-vtrans--warn">{TRANSCRIPTION_TIMEOUT_USER_MESSAGE}</span>
          {onClipChange ? (
            <button type="button" className="nilo-vtrans__link" onClick={() => void runTranscribe(true)}>
              {retryLabel}
            </button>
          ) : null}
        </div>
      )
    }
    if (hasText) {
      return (
        <p className="nilo-vtrans nilo-vtrans--compact" title={clip.transcription ?? undefined}>
          {clip.transcription}
        </p>
      )
    }
    if (showFailed) {
      return (
        <div className="nilo-vtrans nilo-vtrans--compact nilo-vtrans--row">
          <span className="nilo-vtrans--fail">{TRANSCRIPTION_FAILED_USER_MESSAGE}</span>
          {onClipChange ? (
            <button type="button" className="nilo-vtrans__link" onClick={() => void runTranscribe(true)}>
              {retryLabel}
            </button>
          ) : null}
        </div>
      )
    }
    if (!hasText && showGenerate && onClipChange) {
      return (
        <button type="button" className="nilo-vtrans__link" onClick={() => void runTranscribe()}>
          Generar transcripción
        </button>
      )
    }
    return null
  }

  return (
    <div className="nilo-vtrans">
      <div className="nilo-vtrans__head">
        <span className="nilo-vtrans__label">Transcripción</span>
        <span
          className={`nilo-vtrans__badge nilo-vtrans__badge--${
            showFailed || showTimeout ? 'fail' : status === 'done' ? 'ok' : 'muted'
          }`}
        >
          {showTimeout
            ? 'Tiempo agotado'
            : transcriptionStatusLabel(pending ? 'pending' : status)}
        </span>
      </div>

      {pending ? (
        <p className="nilo-vtrans__pending" aria-live="polite">
          <MaterialIcon name="progress_activity" size={20} className="nilo-vtrans__spin" />
          Transcribiendo…
        </p>
      ) : showTimeout ? (
        <p className="nilo-vtrans__error" role="alert">
          {TRANSCRIPTION_TIMEOUT_USER_MESSAGE}
        </p>
      ) : showFailed ? (
        <p className="nilo-vtrans__error" role="alert">
          {TRANSCRIPTION_FAILED_USER_MESSAGE}
        </p>
      ) : editable ? (
        <label className="nilo-vtrans__field">
          <textarea
            className="nilo-vtrans__textarea"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={6}
            placeholder={
              status === 'failed'
                ? 'La transcripción automática falló. Escribe o corrige el texto…'
                : 'Texto transcrito o corrección manual…'
            }
          />
        </label>
      ) : hasText ? (
        <p className="nilo-vtrans__text">{clip.transcription}</p>
      ) : (
        <p className="nilo-vtrans__empty">Aún no hay texto transcrito para esta nota.</p>
      )}

      <div className="nilo-vtrans__actions">
        {(showGenerate || showTimeout || showFailed) && onClipChange ? (
          <button
            type="button"
            className="nilo-vtrans__btn"
            disabled={pending || saving}
            onClick={() => void runTranscribe(showFailed || showTimeout)}
          >
            <MaterialIcon name="transcribe" size={18} />
            {showFailed || showTimeout ? 'Reintentar transcripción' : 'Generar transcripción'}
          </button>
        ) : null}
        {editable && !pending ? (
          <button
            type="button"
            className="nilo-vtrans__btn nilo-vtrans__btn--primary"
            disabled={saving}
            onClick={() => void saveManual()}
          >
            <MaterialIcon name="save" size={18} />
            {saving ? 'Guardando…' : 'Guardar corrección'}
          </button>
        ) : null}
      </div>
    </div>
  )
}