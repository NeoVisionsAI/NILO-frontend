import type { NodeHealthCheckResponse } from '@/types/monitoring-lifecycle'

/** Texto legible para toasts / avisos a partir del health check del nodo. */
export function formatNodeHealthMessage(health: NodeHealthCheckResponse): string {
  const lines: string[] = []
  if (health.summary?.trim()) lines.push(health.summary.trim())
  if (health.issues?.length) lines.push(health.issues.join(' · '))
  if (!health.ready_for_monitoring && lines.length === 0) {
    lines.push('El nodo no está listo para monitorizar.')
  }
  if (health.devices) {
    const cam =
      health.devices.camera_connected === true
        ? 'Cámara conectada'
        : health.devices.camera_connected === false
          ? 'Cámara no detectada'
          : null
    const mic =
      health.devices.microphone_count != null
        ? `${health.devices.microphone_count} micrófono(s)`
        : null
    const dev = [cam, mic].filter(Boolean).join(' · ')
    if (dev) lines.push(dev)
  }
  return lines.join('\n')
}