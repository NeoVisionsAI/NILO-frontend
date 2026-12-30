import { audioRecordingService } from '@/services/audio-recording.service'
import type { AudioRecording, TranscriptionStatus } from '@/types/monitoring-session'

export const VOICE_TRANSCRIPTION_POLL_MS = 2000
export const VOICE_TRANSCRIPTION_POLL_MAX_MS = 90_000

export const TRANSCRIPTION_FAILED_USER_MESSAGE =
  'No se pudo transcribir la nota de voz. Comprueba el audio o inténtalo de nuevo.'

export const TRANSCRIPTION_TIMEOUT_USER_MESSAGE = 'La transcripción no ha terminado a tiempo.'

export const TRANSCRIPTION_UNAVAILABLE_MESSAGE =
  'El servicio de transcripción no está disponible.'

export type VoiceTranscriptionErrorCode =
  | 'TRANSCRIPTION_FAILED'
  | 'TRANSCRIPTION_TIMEOUT'
  | 'TRANSCRIPTION_UNAVAILABLE'

export class VoiceTranscriptionError extends Error {
  constructor(
    message: string,
    public code: VoiceTranscriptionErrorCode,
    public clip?: AudioRecording,
  ) {
    super(message)
    this.name = 'VoiceTranscriptionError'
  }
}

export function normalizeTranscriptionStatus(
  status: TranscriptionStatus | null | undefined,
): TranscriptionStatus {
  if (!status || status === 'none') return 'none'
  return status
}

export function isTranscriptionSettled(status: TranscriptionStatus | null | undefined): boolean {
  const s = normalizeTranscriptionStatus(status)
  return s === 'done' || s === 'failed'
}

export function transcriptionStatusLabel(status: TranscriptionStatus | null | undefined): string {
  switch (normalizeTranscriptionStatus(status)) {
    case 'pending':
      return 'Transcribiendo…'
    case 'done':
      return 'Transcripción lista'
    case 'failed':
      return 'Error transcripción'
    default:
      return 'Sin transcripción'
  }
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** Polling GET /audio/{id} hasta done, failed o timeout cliente. */
export async function waitForVoiceTranscription(
  audioId: string,
  options?: {
    intervalMs?: number
    maxMs?: number
    onTick?: (clip: AudioRecording) => void
    signal?: AbortSignal
  },
): Promise<AudioRecording> {
  const intervalMs = options?.intervalMs ?? VOICE_TRANSCRIPTION_POLL_MS
  const maxMs = options?.maxMs ?? VOICE_TRANSCRIPTION_POLL_MAX_MS
  const deadline = Date.now() + maxMs

  while (Date.now() < deadline) {
    if (options?.signal?.aborted) {
      throw new VoiceTranscriptionError('Cancelado', 'TRANSCRIPTION_TIMEOUT')
    }
    const clip = await audioRecordingService.get(audioId)
    options?.onTick?.(clip)
    const status = normalizeTranscriptionStatus(clip.transcription_status)
    if (status === 'done') return clip
    if (status === 'failed') {
      throw new VoiceTranscriptionError(TRANSCRIPTION_FAILED_USER_MESSAGE, 'TRANSCRIPTION_FAILED', clip)
    }
    await sleep(intervalMs)
  }

  let last: AudioRecording | undefined
  try {
    last = await audioRecordingService.get(audioId)
    options?.onTick?.(last)
    const tail = normalizeTranscriptionStatus(last.transcription_status)
    if (tail === 'done') return last
    if (tail === 'failed') {
      throw new VoiceTranscriptionError(TRANSCRIPTION_FAILED_USER_MESSAGE, 'TRANSCRIPTION_FAILED', last)
    }
  } catch (err) {
    if (err instanceof VoiceTranscriptionError) throw err
  }

  throw new VoiceTranscriptionError(TRANSCRIPTION_TIMEOUT_USER_MESSAGE, 'TRANSCRIPTION_TIMEOUT', last)
}

/** POST /audio/{id}/transcribe?run_async=true (+ force opcional). */
export async function startVoiceTranscriptionAsync(
  audioId: string,
  opts?: { force?: boolean; language?: string },
): Promise<AudioRecording> {
  return audioRecordingService.transcribe(audioId, { ...opts, runAsync: true })
}

/**
 * Tras upload: si `none`, dispara async; si `pending`, solo polling; si `failed`, devuelve tal cual.
 */
export async function followVoiceTranscriptionAfterUpload(
  audioId: string,
  options?: {
    onTick?: (clip: AudioRecording) => void
    signal?: AbortSignal
  },
): Promise<AudioRecording> {
  let clip = await audioRecordingService.get(audioId)
  options?.onTick?.(clip)
  let status = normalizeTranscriptionStatus(clip.transcription_status)
  if (status === 'done' || status === 'failed') return clip

  if (status === 'none') {
    clip = await startVoiceTranscriptionAsync(audioId)
    options?.onTick?.(clip)
    status = normalizeTranscriptionStatus(clip.transcription_status)
    if (status === 'done' || status === 'failed') return clip
  }

  return waitForVoiceTranscription(audioId, options)
}

/** Reintentar: force + async y polling con timeout. */
export async function retryVoiceTranscription(
  audioId: string,
  options?: {
    onTick?: (clip: AudioRecording) => void
    signal?: AbortSignal
  },
): Promise<AudioRecording> {
  await startVoiceTranscriptionAsync(audioId, { force: true })
  return waitForVoiceTranscription(audioId, options)
}

/** @deprecated Usar waitForVoiceTranscription / followVoiceTranscriptionAfterUpload */
export async function pollTranscriptionUntilSettled(
  audioId: string,
  options?: {
    intervalMs?: number
    maxAttempts?: number
    onTick?: (clip: AudioRecording) => void
    signal?: AbortSignal
  },
): Promise<AudioRecording> {
  const intervalMs = options?.intervalMs ?? VOICE_TRANSCRIPTION_POLL_MS
  const maxAttempts = options?.maxAttempts ?? Math.ceil(VOICE_TRANSCRIPTION_POLL_MAX_MS / intervalMs)
  try {
    return await waitForVoiceTranscription(audioId, {
      intervalMs,
      maxMs: maxAttempts * intervalMs,
      onTick: options?.onTick,
      signal: options?.signal,
    })
  } catch (err) {
    if (err instanceof VoiceTranscriptionError && err.clip) return err.clip
    throw err
  }
}

/** @deprecated Usar startVoiceTranscriptionAsync */
export async function requestVoiceTranscription(
  audioId: string,
  opts?: { force?: boolean; language?: string },
): Promise<AudioRecording> {
  if (opts?.force) {
    return startVoiceTranscriptionAsync(audioId, opts)
  }
  return followVoiceTranscriptionAfterUpload(audioId)
}