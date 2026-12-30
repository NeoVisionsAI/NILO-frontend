export interface MonitoringActionType {
  id: number
  name: string
  description: string
  is_other: boolean
  is_active: boolean
}

export interface MonitoringSessionAction {
  id: string
  session_id: string
  patient_id: string
  node_id?: string | null
  action_type_id: number
  started_at: string
  ended_at?: string | null
  comments?: string | null
  recorded_by?: string | null
  created_at: string
  updated_at: string
}

export interface MonitoringSessionActionCreate {
  session_id: string
  patient_id: string
  action_type_id: number
  started_at: string
  ended_at?: string | null
  comments?: string | null
  node_id?: string | null
}

export interface MonitoringSessionActionUpdate {
  ended_at?: string | null
  started_at?: string
  comments?: string | null
  action_type_id?: number
}