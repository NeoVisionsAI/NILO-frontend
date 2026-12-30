import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { patientService } from '@/services/patient.service'
import { patientMonitoringService } from '@/services/patient-monitoring.service'
import type { MonitoringSession } from '@/types/monitoring-session'
import { nodeService } from '@/services/node.service'
import { toast } from '@/lib/toast'
import {
  patientDisplayName,
  patientProfileToInput,
  type MonitoringActivePatient,
  type Node,
  type NodeCreate,
  type NodeUpdate,
  type NodeWithApiKeyOut,
  type PatientUser,
  type PatientUserCreate,
  type PatientUserUpdate,
} from '@/types'

interface ClinicalDataValue {
  patients: PatientUser[]
  nodes: Node[]
  monitoringActive: MonitoringActivePatient[]
  loading: boolean
  refresh: () => Promise<void>
  createPatient: (body: PatientUserCreate) => Promise<PatientUser>
  updatePatient: (id: string, body: PatientUserUpdate) => Promise<PatientUser>
  setPatientMonitoring: (
    patient: PatientUser,
    enable: boolean,
    activeSessionId?: string | null,
  ) => Promise<{ patient: PatientUser; session: MonitoringSession | null }>
  assignPatientNode: (patientId: string, nodeId: string | null) => Promise<PatientUser>
  deletePatient: (id: string) => Promise<void>
  createNode: (body: NodeCreate) => Promise<NodeWithApiKeyOut>
  updateNode: (id: string, body: NodeUpdate) => Promise<Node>
  rotateNodeApiKey: (id: string) => Promise<NodeWithApiKeyOut>
  deleteNode: (id: string) => Promise<void>
}

function nodeWithoutSecret<T extends NodeWithApiKeyOut>(record: T): Node {
  const { api_key: _secret, ...rest } = record
  return rest
}

const ClinicalDataContext = createContext<ClinicalDataValue | undefined>(undefined)

export function ClinicalDataProvider({ children }: { children: ReactNode }) {
  const [patients, setPatients] = useState<PatientUser[]>([])
  const [nodes, setNodes] = useState<Node[]>([])
  const [monitoringActive, setMonitoringActive] = useState<MonitoringActivePatient[]>([])
  const [loading, setLoading] = useState(true)

  const refreshMonitoringActive = useCallback(async () => {
    try {
      const list = await patientService.listMonitoringActive()
      setMonitoringActive(list)
    } catch {
      /* el cliente API ya muestra el toast si aplica */
    }
  }, [])

  const refresh = useCallback(async () => {
    setLoading(true)
    const [pRes, nRes] = await Promise.allSettled([
      patientService.list(),
      nodeService.list({}, true),
    ])
    if (pRes.status === 'fulfilled') {
      setPatients(pRes.value.filter((u) => u.type_user === 'patient'))
    }
    if (nRes.status === 'fulfilled') setNodes(nRes.value)
    await refreshMonitoringActive()
    setLoading(false)
  }, [refreshMonitoringActive])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const createPatient = useCallback(
    async (body: PatientUserCreate) => {
      const created = await patientService.create(body)
      setPatients((prev) => [...prev, created])
      await refreshMonitoringActive()
      toast.success(`Paciente «${patientDisplayName(created)}» creado correctamente.`)
      return created
    },
    [refreshMonitoringActive],
  )

  const updatePatient = useCallback(
    async (id: string, body: PatientUserUpdate) => {
      const updated = await patientService.update(id, body)
      setPatients((prev) => prev.map((p) => (p.id === id ? updated : p)))
      await refreshMonitoringActive()
      return updated
    },
    [refreshMonitoringActive],
  )

  const setPatientMonitoring = useCallback(
    async (patient: PatientUser, enable: boolean, activeSessionId?: string | null) => {
      const profileInput = patientProfileToInput(patient.patient_profile)
      if (enable) {
        const result = await patientMonitoringService.start(patient, profileInput)
        setPatients((prev) => prev.map((p) => (p.id === result.user.id ? result.user : p)))
        await refreshMonitoringActive()
        return { patient: result.user, session: result.session, lifecycle: result }
      }
      const user = await patientMonitoringService.stop(patient, profileInput, { activeSessionId })
      setPatients((prev) => prev.map((p) => (p.id === user.id ? user : p)))
      await refreshMonitoringActive()
      return { patient: user, session: null }
    },
    [refreshMonitoringActive],
  )

  const assignPatientNode = useCallback(
    async (patientId: string, nodeId: string | null) => {
      const updated = await patientService.assignNode(patientId, nodeId)
      setPatients((prev) => prev.map((p) => (p.id === patientId ? updated : p)))
      await refreshMonitoringActive()
      toast.success(nodeId ? 'Nodo asignado al paciente.' : 'Nodo desasignado.')
      return updated
    },
    [refreshMonitoringActive],
  )

  const deletePatient = useCallback(
    async (id: string) => {
      await patientService.remove(id)
      setPatients((prev) => prev.filter((p) => p.id !== id))
      await refreshMonitoringActive()
      toast.success('Paciente eliminado.')
    },
    [refreshMonitoringActive],
  )

  const createNode = useCallback(async (body: NodeCreate) => {
    const created = await nodeService.create(body)
    setNodes((prev) => [...prev, nodeWithoutSecret(created)])
    return created
  }, [])

  const rotateNodeApiKey = useCallback(async (id: string) => {
    const result = await nodeService.rotateApiKey(id)
    setNodes((prev) => prev.map((n) => (n.id === id ? nodeWithoutSecret(result) : n)))
    return result
  }, [])

  const updateNode = useCallback(async (id: string, body: NodeUpdate) => {
    const updated = await nodeService.update(id, body)
    setNodes((prev) => prev.map((n) => (n.id === id ? updated : n)))
    toast.success(`Nodo «${updated.name}» actualizado.`)
    return updated
  }, [])

  const deleteNode = useCallback(async (id: string) => {
    await nodeService.remove(id)
    setNodes((prev) => prev.filter((n) => n.id !== id))
    toast.success('Nodo eliminado.')
  }, [])

  const value = useMemo<ClinicalDataValue>(
    () => ({
      patients,
      nodes,
      monitoringActive,
      loading,
      refresh,
      createPatient,
      updatePatient,
      setPatientMonitoring,
      assignPatientNode,
      deletePatient,
      createNode,
      updateNode,
      rotateNodeApiKey,
      deleteNode,
    }),
    [
      patients,
      nodes,
      monitoringActive,
      loading,
      refresh,
      createPatient,
      updatePatient,
      setPatientMonitoring,
      assignPatientNode,
      deletePatient,
      createNode,
      updateNode,
      rotateNodeApiKey,
      deleteNode,
    ],
  )

  return <ClinicalDataContext.Provider value={value}>{children}</ClinicalDataContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useClinicalData(): ClinicalDataValue {
  const ctx = useContext(ClinicalDataContext)
  if (!ctx) throw new Error('useClinicalData debe usarse dentro de ClinicalDataProvider')
  return ctx
}
