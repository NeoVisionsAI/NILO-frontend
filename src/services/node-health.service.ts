import { api } from './api'
import type { NodeHealthCheckResponse } from '@/types/monitoring-lifecycle'
import { buildQueryString } from '@/types/admin-common'

export const nodeHealthService = {
  healthCheck(
    nodeId: string,
    params?: { include_devices?: boolean; timeout_sec?: number },
  ): Promise<NodeHealthCheckResponse> {
    const q = buildQueryString({
      include_devices: params?.include_devices ?? true,
      timeout_sec: params?.timeout_sec ?? 8,
    })
    return api.post<NodeHealthCheckResponse>(`/nodes/${nodeId}/health-check${q}`, {}, { silent: true })
  },
}