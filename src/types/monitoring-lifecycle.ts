import type { MonitoringSession } from './monitoring-session'
import type { PatientUser } from './patient'

export interface NodeDeviceSummary {
  camera_connected?: boolean | null
  microphone_count?: number | null
  extra?: Record<string, unknown>
}

export interface NodeHealthCheckResponse {
  ok: boolean
  alive: boolean
  ready_for_monitoring: boolean
  node_id?: string | null
  node_short_id: string
  request_id?: string
  command_topic?: string
  response_topic?: string | null
  summary?: string | null
  devices?: NodeDeviceSummary | null
  issues?: string[]
  elapsed_ms?: number
}

export interface MonitoringMqttInfo {
  topic: string
  node_short_id: string
  action?: string
}

export interface MonitoringLifecycleResponse {
  user: PatientUser
  session: MonitoringSession
  node_health?: NodeHealthCheckResponse | null
  mqtt?: MonitoringMqttInfo | null
}

export interface NodeNotReadyDetail {
  code?: string
  message?: string
  health?: NodeHealthCheckResponse
}