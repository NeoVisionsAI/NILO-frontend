import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  /** Textarea editable + PATCH (modal / detalle nota de audio). */
  editable?: boolean
  /** Tras upload sin AUTO_TRANSCRIBE: dispara POST async una vez si status `none`. */
  autoStartTranscription?: boolean
  onClipChange?: (clip: AudioRecording) => void
  /** true si el borrador difiere del texto persistido en Mongo. */
  onDirtyChange?: (dirty: boolean) => void
  compact?: boolean
}

export function VoiceNoteTranscriptBlock({
  clip,
  editable = false,
  autoStartTranscription = false,
  onClipChange,
  onDirtyChange,
  compact = false,
}: VoiceNoteTranscriptBlockProps) {
  const [localBusy, setLocalBusy] = useState(false)
  const [pollTimedOut, setPollTimedOut] = useState(false)
  const [draft, setDraft] = useState(clip.transcription ?? '')
  const [saving, setSaving] = useState(false)
  const pollGenRef = useRef(0)

  const persistedText = clip.transcription ?? ''

  useEffect(() => {
    setDraft(clip.transcription ?? '')
  }, [clip.id, clip.transcription])

  const dirty = useMemo(() => draft.trim() !== persistedText.trim(), [draft, persistedText])

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  const status = normalizeTranscriptionStatus(clip.transcription_status)
  const hasPersistedText = Boolean(persistedText.trim())
  const showTimeout = pollTimedOut
  const showFailed = status === 'failed' && !showTimeout
  const pending =
    !showTimeout && !showFailed && (localBusy || status === 'pending')
  const showGenerate =
    !pending &&
    !showTimeout &&
    (status === 'none' || showFailed || (!hasPersistedText && status !== 'done'))
  const canPersist = editable && !pending && !saving
  const saveLabel = dirty ? 'Guardar corrección' : 'Confirmar transcripción'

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
        toast.info('Revisa el texto y confírmalo para dejarlo registrado en la sesión.')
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

  async function persistTranscription() {
    setSaving(true)
    try {
      const updated = await audioRecordingService.saveTranscription(clip.id, draft.trim())
      mergeClip(updated)
      toast.success(dirty ? 'Transcripción guardada en la sesión.' : 'Transcripción confirmada.')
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
    if (hasPersistedText) {
      return (
        <p className="nilo-vtrans nilo-vtrans--compact" title={persistedText}>
          {persistedText}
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
    if (!hasPersistedText && showGenerate && onClipChange) {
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
      ) : (
        <>
          {showTimeout ? (
            <p className="nilo-vtrans__error" role="alert">
              {TRANSCRIPTION_TIMEOUT_USER_MESSAGE}
            </p>
          ) : null}
          {showFailed ? (
            <p className="nilo-vtrans__error" role="alert">
              {TRANSCRIPTION_FAILED_USER_MESSAGE}
            </p>
          ) : null}
          {editable ? (
            <label className="nilo-vtrans__field">
              <span className="nilo-vtrans__hint">
                Revisa el texto automático, corrígelo si hace falta y confírmalo para que quede guardado en la sesión.
              </span>
              <textarea
                className="nilo-vtrans__textarea"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={6}
                disabled={saving}
                placeholder={
                  showFailed
                    ? 'Escribe la transcripción manualmente o reintenta la automática…'
                    : 'Texto transcrito (Whisper) — corrige si hace falta y confirma…'
                }
              />
              {dirty ? <span className="nilo-vtrans__unsaved">Cambios sin guardar en el servidor</span> : null}
            </label>
          ) : hasPersistedText ? (
            <p className="nilo-vtrans__text">{persistedText}</p>
          ) : (
            <p className="nilo-vtrans__empty">Aún no hay texto transcrito para esta nota.</p>
          )}
        </>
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
        {canPersist ? (
          <button
            type="button"
            className="nilo-vtrans__btn nilo-vtrans__btn--primary"
            disabled={saving}
            onClick={() => void persistTranscription()}
          >
            <MaterialIcon name={dirty ? 'save' : 'check'} size={18} />
            {saving ? 'Guardando…' : saveLabel}
          </button>
        ) : null}
      </div>
    </div>
  )
}