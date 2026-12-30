import type { ReactNode } from 'react'
import { MaterialIcon } from '@/components/ui/MaterialIcon'
import type { MonitoringSession } from '@/types/monitoring-session'
import type { Node, PatientUser } from '@/types'
import { ActiveSessionInfo } from './ActiveSessionInfo'
import { PatientAvatarMenu } from './PatientAvatarMenu'
import { PatientNodeAssignPicker } from './PatientNodeAssignPicker'
import { SessionElapsedBadge } from './SessionElapsedBadge'
import './PatientDetailHeader.css'
import './PatientNodeAssignPicker.css'

export type PatientViewMode = 'live' | 'explore'

interface PatientDetailHeaderProps {
  patient: PatientUser
  fullName: string
  avatar: ReactNode
  monitoring: boolean
  /** Mostrar Live solo con monitorización y sesión activa resuelta */
  liveAvailable: boolean
  togglingMonitor: boolean
  onMonitoringToggle: () => void
  activeSession: MonitoringSession | null
  loadingSession: boolean
  onSessionUpdated?: (session: MonitoringSession) => void
  viewMode: PatientViewMode
  onViewModeChange: (mode: PatientViewMode) => void
  assignedNodeId: string
  nodes: Node[]
  assigningNode: boolean
  onNodeSelect: (nodeId: string | null) => void
  devToolsSlot?: ReactNode
  onEdit: () => void
  onDelete: () => void
}

function profileChip(label: string, value: string | null | undefined) {
  if (!value?.trim()) return null
  return (
    <span className="nilo-pdetail-hdr__chip" title={label}>
      <span className="nilo-pdetail-hdr__chip-k">{label}</span>
      <span className="nilo-pdetail-hdr__chip-v">{value}</span>
    </span>
  )
}

export function PatientDetailHeader({
  patient: p,
  fullName,
  avatar,
  monitoring,
  liveAvailable,
  togglingMonitor,
  onMonitoringToggle,
  activeSession,
  loadingSession,
  onSessionUpdated,
  viewMode,
  onViewModeChange,
  assignedNodeId,
  nodes,
  assigningNode,
  onNodeSelect,
  devToolsSlot,
  onEdit,
  onDelete,
}: PatientDetailHeaderProps) {
  const profile = p.patient_profile
  const nodeSelected = Boolean(assignedNodeId)
  const monitoringToggleDisabled = togglingMonitor || !nodeSelected

  return (
    <header className="nilo-pdetail-hdr">
      <section className="nilo-pdetail-hdr__top" aria-label="Identidad del paciente">
        <PatientAvatarMenu patientName={fullName} onEdit={onEdit} onDelete={onDelete}>
          {avatar}
        </PatientAvatarMenu>

        <div className="nilo-pdetail-hdr__identity">
          <h1 className="nilo-pdetail-hdr__name">{fullName}</h1>
          <div className="nilo-pdetail-hdr__chips">
            {profileChip('NHC', profile.medical_record_number)}
            {profileChip('Habitación', profile.room)}
            {profileChip('Cama', profile.bed)}
            {profileChip('Sexo', profile.sex ?? undefined)}
            {profileChip('Tipo', profile.type_patient)}
          </div>

        </div>

        <div className="nilo-pdetail-hdr__controls">
          <div className="nilo-pdetail-hdr__mon-strip" aria-label="Monitorización y sesión">
            <button
              type="button"
              role="switch"
              aria-checked={monitoring}
              disabled={monitoringToggleDisabled}
              title={!nodeSelected ? 'Asigna un nodo NILO para activar o detener la monitorización' : undefined}
              className={`nilo-pdetail-hdr__mon-pill${monitoring ? ' nilo-pdetail-hdr__mon-pill--on' : ''}`}
              onClick={onMonitoringToggle}
            >
              <span className="nilo-pdetail-hdr__mon-pill-track" aria-hidden>
                <span className="nilo-pdetail-hdr__mon-pill-thumb" />
              </span>
              <span className="nilo-pdetail-hdr__mon-pill-text">
                {monitoring ? 'Monitorizando..' : 'Monitorización desactivada'}
              </span>
            </button>

            {monitoring && activeSession?.status === 'active' && (
              <SessionElapsedBadge startedAt={activeSession.started_at} />
            )}

            {monitoring &&
              (activeSession ? (
                <ActiveSessionInfo
                  session={activeSession}
                  loading={loadingSession}
                  onSessionUpdated={onSessionUpdated}
                  compact
                  strip
                  hideElapsed
                />
              ) : loadingSession ? (
                <p className="nilo-pdetail-hdr__session-empty">Cargando sesión…</p>
              ) : (
                <p className="nilo-pdetail-hdr__session-warn">Sin sesión abierta.</p>
              ))}
          </div>

          <div className="nilo-pdetail-hdr__actions-row">
            <div className="nilo-pdetail-hdr__view-switch" role="group" aria-label="Vista de contenido">
              {liveAvailable && (
                <button
                  type="button"
                  className={`nilo-pdetail-hdr__view${viewMode === 'live' ? ' nilo-pdetail-hdr__view--on' : ''}`}
                  aria-pressed={viewMode === 'live'}
                  onClick={() => onViewModeChange('live')}
                >
                  <span className="nilo-pdetail-hdr__live-dot" aria-hidden />
                  <MaterialIcon name="monitor_heart" size={18} />
                  Live
                </button>
              )}
              <button
                type="button"
                className={`nilo-pdetail-hdr__view${viewMode === 'explore' ? ' nilo-pdetail-hdr__view--on' : ''}`}
                aria-pressed={viewMode === 'explore'}
                onClick={() => onViewModeChange('explore')}
              >
                <MaterialIcon name="database_search" size={18} />
                Explorar
              </button>
            </div>

            <PatientNodeAssignPicker
              nodes={nodes}
              value={assignedNodeId}
              disabled={monitoring}
              assigning={assigningNode}
              onSelect={onNodeSelect}
            />

            {devToolsSlot}
          </div>
        </div>
      </section>
    </header>
  )
}