import { MaterialIcon } from '@/components/ui/MaterialIcon'
import type { MonitoringActionType, MonitoringSessionAction } from '@/types/monitoring-action'
import './ExploreActionsPanel.css'

interface ExploreActionsPanelProps {
  actions: MonitoringSessionAction[]
  typeById: Map<number, MonitoringActionType>
  loading: boolean
  onFinish: (action: MonitoringSessionAction) => void
  onEdit: (action: MonitoringSessionAction) => void
  finishingId?: string | null
}

function fmt(ts: string): string {
  return new Date(ts).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'medium' })
}

export function ExploreActionsPanel({
  actions,
  typeById,
  loading,
  onFinish,
  onEdit,
  finishingId,
}: ExploreActionsPanelProps) {
  if (loading) {
    return <p className="nilo-explore-actions__empty">Cargando acciones…</p>
  }

  if (actions.length === 0) {
    return (
      <p className="nilo-explore-actions__empty">
        <MaterialIcon name="bolt" size={28} />
        No hay acciones registradas en esta sesión.
      </p>
    )
  }

  const open = actions.filter((a) => !a.ended_at)
  const closed = actions.filter((a) => a.ended_at)

  function renderRow(action: MonitoringSessionAction, incomplete: boolean) {
    const type = typeById.get(action.action_type_id)
    const title = type?.name ?? `Tipo #${action.action_type_id}`
    return (
      <li key={action.id} className="nilo-explore-actions__row">
        <div className="nilo-explore-actions__icon" aria-hidden>
          <MaterialIcon name={incomplete ? 'pending' : 'check_circle'} size={22} />
        </div>
        <div className="nilo-explore-actions__body">
          <strong>{title}</strong>
          <span>
            {fmt(action.started_at)}
            {action.ended_at ? ` → ${fmt(action.ended_at)}` : ' · en curso'}
          </span>
          {action.comments ? <p className="nilo-explore-actions__comments">{action.comments}</p> : null}
        </div>
        <div className="nilo-explore-actions__btns">
          <button type="button" className="nilo-explore-actions__edit" onClick={() => onEdit(action)}>
            <MaterialIcon name="edit" size={16} />
            Editar
          </button>
          {incomplete ? (
            <button
              type="button"
              className="nilo-explore-actions__finish"
              disabled={finishingId === action.id}
              onClick={() => onFinish(action)}
            >
              {finishingId === action.id ? '…' : 'Finalizar'}
            </button>
          ) : (
            <span className="nilo-explore-actions__badge">Completada</span>
          )}
        </div>
      </li>
    )
  }

  return (
    <div className="nilo-explore-actions">
      {open.length > 0 ? (
        <section>
          <h3 className="nilo-explore-actions__head">En curso ({open.length})</h3>
          <ul className="nilo-explore-actions__list">{open.map((a) => renderRow(a, true))}</ul>
        </section>
      ) : null}
      <section>
        <h3 className="nilo-explore-actions__head">
          {open.length > 0 ? 'Completadas' : 'Registro'} ({closed.length})
        </h3>
        <ul className="nilo-explore-actions__list">{closed.map((a) => renderRow(a, false))}</ul>
      </section>
    </div>
  )
}