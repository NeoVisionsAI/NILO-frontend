import { clinicalPatientService } from './clinical-patient.service'
import { monitoringSessionService } from './monitoring-session.service'
import { patientService } from './patient.service'
import type { MonitoringSession } from '@/types/monitoring-session'
import type {
  MonitoringLifecycleResponse,
  NodeNotReadyDetail,
} from '@/types/monitoring-lifecycle'
import type { PatientProfile, PatientProfileInput, PatientUser } from '@/types'
import { ApiError } from './api'

function profileNeedsSync(user: PatientUser, input: PatientProfileInput): boolean {
  const p = user.patient_profile
  return (
    input.type_patient !== p.type_patient ||
    (input.node_id ?? null) !== (p.node_id ?? null) ||
    (input.medical_record_number ?? '') !== (p.medical_record_number ?? '') ||
    (input.room ?? '') !== (p.room ?? '') ||
    (input.bed ?? '') !== (p.bed ?? '') ||
    (input.notes ?? '') !== (p.notes ?? '')
  )
}

/**
 * Monitorización: lifecycle vía `POST /users/{id}/monitoring/start|stop`.
 * No crear sesión con `POST /sessions` + UUID desde el toggle.
 */
export const patientMonitoringService = {
  async resolveActiveSession(
    _userId: string,
    profile: Pick<PatientProfile, 'monitoring_active' | 'active_session_id'>,
  ): Promise<MonitoringSession | null> {
    if (!profile.monitoring_active) return null

    if (profile.active_session_id) {
      try {
        const session = await monitoringSessionService.get(profile.active_session_id)
        if (session.status === 'active') return session
      } catch {
        return null
      }
    }

    return null
  },

  async start(
    user: PatientUser,
    profileInput: PatientProfileInput,
  ): Promise<MonitoringLifecycleResponse> {
    if (!profileInput.node_id) {
      throw Object.assign(new Error('Asigna un nodo NILO antes de monitorizar.'), {
        code: 'NO_NODE_ASSIGNED' as const,
      })
    }
    const clinical = await clinicalPatientService.resolveByUserId(user.id)
    if (!clinical) {
      throw Object.assign(new Error('No clinical patient'), { code: 'NO_CLINICAL_PATIENT' as const })
    }

    let currentUser = user
    if (profileNeedsSync(user, profileInput)) {
      currentUser = await patientService.update(user.id, {
        patient_profile: {
          ...profileInput,
          monitoring_active: user.patient_profile.monitoring_active,
        },
      })
    }

    if (currentUser.patient_profile.monitoring_active && currentUser.patient_profile.active_session_id) {
      try {
        const session = await monitoringSessionService.get(currentUser.patient_profile.active_session_id)
        if (session.status === 'active') {
          return { user: currentUser, session, node_health: null, mqtt: null }
        }
      } catch {
        /* continuar con start */
      }
    }

    try {
      return await patientService.monitoringStart(user.id, true)
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) {
        const detail = err.detail as NodeNotReadyDetail | undefined
        if (detail?.code === 'node_not_ready' || detail?.health) {
          throw Object.assign(new Error(detail?.message ?? err.message), {
            code: 'NODE_NOT_READY' as const,
            health: detail?.health,
            httpStatus: 503,
          })
        }
        throw Object.assign(new Error(err.message), { code: 'MQTT_UNAVAILABLE' as const })
      }
      if (err instanceof ApiError) {
        throw Object.assign(new Error(err.message), { code: 'MONITORING_START_FAILED' as const })
      }
      throw err
    }
  },

  async stop(
    user: PatientUser,
    profileInput: PatientProfileInput,
    _hints: { activeSessionId?: string | null } = {},
  ): Promise<PatientUser> {
    if (!profileInput.node_id) {
      throw Object.assign(new Error('Asigna un nodo NILO antes de detener la monitorización.'), {
        code: 'NO_NODE_ASSIGNED' as const,
      })
    }
    const stoppedUser = await patientService.monitoringStop(user.id)

    if (!profileNeedsSync(stoppedUser, profileInput)) {
      return stoppedUser
    }

    return patientService.update(user.id, {
      patient_profile: {
        ...profileInput,
        monitoring_active: false,
      },
    })
  },
}