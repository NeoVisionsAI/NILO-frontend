import { api } from './api'
import { buildQueryString } from '@/types/admin-common'
import type {
  MonitoringActionType,
  MonitoringSessionAction,
  MonitoringSessionActionCreate,
  MonitoringSessionActionUpdate,
} from '@/types/monitoring-action'

export const monitoringActionService = {
  listTypes(lang = 'es'): Promise<MonitoringActionType[]> {
    return api.get<MonitoringActionType[]>(
      `/monitoring-actions/types${buildQueryString({ lang })}`,
    )
  },

  list(params: { session_id: string; patient_id?: string }): Promise<MonitoringSessionAction[]> {
    return api.get<MonitoringSessionAction[]>(
      `/monitoring-actions${buildQueryString(params)}`,
    )
  },

  get(id: string): Promise<MonitoringSessionAction> {
    return api.get<MonitoringSessionAction>(`/monitoring-actions/${id}`)
  },

  create(body: MonitoringSessionActionCreate): Promise<MonitoringSessionAction> {
    return api.post<MonitoringSessionAction>('/monitoring-actions', body)
  },

  update(id: string, body: MonitoringSessionActionUpdate): Promise<MonitoringSessionAction> {
    return api.patch<MonitoringSessionAction>(`/monitoring-actions/${id}`, body)
  },

  remove(id: string): Promise<void> {
    return api.delete<void>(`/monitoring-actions/${id}`)
  },
}