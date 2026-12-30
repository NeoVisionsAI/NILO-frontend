import type { ReactNode } from 'react'
import { ExploreSessionHeaderActions } from './ExploreSessionPicker'
import type { MonitoringSession } from '@/types/monitoring-session'
import './ExploreCondataToolbar.css'

interface ExploreCondataToolbarProps {
  sessions: MonitoringSession[]
  selectedSessionId: string | null
  sessionsLoading: boolean
  onSessionChange: (id: string | null) => void
  onViewAll?: () => void
  /** Filtro por fecha (solo pestañas de datos de sesión). */
  dateFilterSlot?: ReactNode
}

export function ExploreCondataToolbar({
  sessions,
  selectedSessionId,
  sessionsLoading,
  onSessionChange,
  onViewAll,
  dateFilterSlot,
}: ExploreCondataToolbarProps) {
  return (
    <div className="nilo-explore-ctools">
      {dateFilterSlot}
      <ExploreSessionHeaderActions
        sessions={sessions}
        selectedSessionId={selectedSessionId}
        sessionsLoading={sessionsLoading}
        onSessionChange={onSessionChange}
        onViewAll={onViewAll}
      />
    </div>
  )
}