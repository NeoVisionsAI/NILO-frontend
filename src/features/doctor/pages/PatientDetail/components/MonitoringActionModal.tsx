import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { MaterialIcon } from '@/components/ui/MaterialIcon'
import {
  actionToLocalInputValue,
  localInputToActionIso,
  validateActionInterval,
} from '@/lib/monitoring-action-datetime'
import { toast } from '@/lib/toast'
import { monitoringActionService } from '@/services/monitoring-action.service'
import type { MonitoringActionType, MonitoringSessionAction } from '@/types/monitoring-action'
import type { MonitoringSession } from '@/types/monitoring-session'
import { useClinicalPatientResolution } from './condata/useClinicalPatientResolution'
import './MonitoringActionModal.css'

export type MonitoringActionModalMode = 'choose' | 'new' | 'finish' | 'edit'

interface MonitoringActionModalProps {
  open: boolean
  userPatientId: string
  session: MonitoringSession | null
  nodeId?: string | null
  initialMode?: MonitoringActionModalMode
  /** Edición de un registro existente (explorar o corrección). */
  actionToEdit?: MonitoringSessionAction | null
  onClose: () => void
  onSaved?: () => void
}

export function MonitoringActionModal({
  open,
  userPatientId,
  session,
  nodeId,
  initialMode = 'choose',
  actionToEdit = null,
  onClose,
  onSaved,
}: MonitoringActionModalProps) {
  const { clinicalPatient, loading: resolving } = useClinicalPatientResolution(userPatientId)
  const [mode, setMode] = useState<MonitoringActionModalMode>(initialMode)
  const [types, setTypes] = useState<MonitoringActionType[]>([])
  const [openActions, setOpenActions] = useState<MonitoringSessionAction[]>([])
  const [loadingMeta, setLoadingMeta] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [typeId, setTypeId] = useState<number | ''>('')
  const [startedAt, setStartedAt] = useState(() => actionToLocalInputValue(new Date()))
  const [hasEndTime, setHasEndTime] = useState(false)
  const [endedAt, setEndedAt] = useState(() => actionToLocalInputValue(new Date()))
  const [comments, setComments] = useState('')
  const [finishActionId, setFinishActionId] = useState('')

  const selectedType = useMemo(
    () => types.find((t) => t.id === typeId) ?? null,
    [typeId, types],
  )
  const finishAction = useMemo(
    () => openActions.find((a) => a.id === finishActionId) ?? null,
    [finishActionId, openActions],
  )
  const editType = useMemo(() => {
    if (!actionToEdit) return null
    return types.find((t) => t.id === actionToEdit.action_type_id) ?? null
  }, [actionToEdit, types])

  useEffect(() => {
    if (!open) return
    if (actionToEdit) {
      setMode('edit')
      setStartedAt(actionToLocalInputValue(actionToEdit.started_at))
      setHasEndTime(Boolean(actionToEdit.ended_at))
      setEndedAt(
        actionToEdit.ended_at
          ? actionToLocalInputValue(actionToEdit.ended_at)
          : actionToLocalInputValue(new Date()),
      )
      setComments(actionToEdit.comments ?? '')
      setTypeId(actionToEdit.action_type_id)
      return
    }
    setMode(initialMode)
    setStartedAt(actionToLocalInputValue(new Date()))
    setHasEndTime(false)
    setEndedAt(actionToLocalInputValue(new Date()))
    setComments('')
    setTypeId('')
    setFinishActionId('')
  }, [open, initialMode, actionToEdit])

  useEffect(() => {
    if (!open || !session?.id || !clinicalPatient?.id) return
    let cancelled = false
    setLoadingMeta(true)
    void Promise.all([
      monitoringActionService.listTypes('es'),
      monitoringActionService.list({ session_id: session.id, patient_id: clinicalPatient.id }),
    ])
      .then(([typeList, actions]) => {
        if (cancelled) return
        setTypes(typeList)
        const openOnly = actions.filter((a) => !a.ended_at)
        setOpenActions(openOnly)
        if (!actionToEdit && initialMode === 'choose' && openOnly.length === 0) {
          setMode('new')
        }
        if (openOnly.length > 0 && !finishActionId && !actionToEdit) {
          setFinishActionId(openOnly[0]!.id)
        }
        if (typeList.length > 0 && typeId === '' && !actionToEdit) {
          setTypeId(typeList[0]!.id)
        }
      })
      .catch(() => {
        if (!cancelled) toast.error('No se pudo cargar el catálogo de acciones.')
      })
      .finally(() => {
        if (!cancelled) setLoadingMeta(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, session?.id, clinicalPatient?.id, initialMode, actionToEdit])

  if (!open) return null

  function validateEndOptional(): boolean {
    if (!hasEndTime) return true
    if (!endedAt.trim()) {
      toast.info('Indica la hora de fin o desactiva «Definir hora de fin».')
      return false
    }
    if (!validateActionInterval(startedAt, endedAt)) {
      toast.error('La hora de fin debe ser igual o posterior al inicio.')
      return false
    }
    return true
  }

  async function submitNew() {
    if (!session || !clinicalPatient || typeId === '') return
    if (selectedType?.is_other && !comments.trim()) {
      toast.info('Describe la acción en comentarios (tipo «Otra»).')
      return
    }
    if (!validateEndOptional()) return
    setSubmitting(true)
    try {
      await monitoringActionService.create({
        session_id: session.id,
        patient_id: clinicalPatient.id,
        action_type_id: Number(typeId),
        started_at: localInputToActionIso(startedAt),
        ended_at: hasEndTime ? localInputToActionIso(endedAt) : null,
        comments: comments.trim() || null,
        node_id: nodeId || null,
      })
      toast.success('Acción registrada.')
      onSaved?.()
      onClose()
    } catch {
      toast.error('No se pudo registrar la acción.')
    } finally {
      setSubmitting(false)
    }
  }

  async function submitEdit() {
    if (!actionToEdit) return
    if (!validateEndOptional()) return
    setSubmitting(true)
    try {
      await monitoringActionService.update(actionToEdit.id, {
        started_at: localInputToActionIso(startedAt),
        ended_at: hasEndTime ? localInputToActionIso(endedAt) : null,
        comments: comments.trim() || null,
      })
      toast.success('Acción actualizada.')
      onSaved?.()
      onClose()
    } catch {
      toast.error('No se pudo guardar los cambios.')
    } finally {
      setSubmitting(false)
    }
  }

  async function submitFinish() {
    if (!finishAction) return
    setSubmitting(true)
    try {
      await monitoringActionService.update(finishAction.id, {
        ended_at: new Date().toISOString(),
        comments: comments.trim() || finishAction.comments || null,
      })
      toast.success('Acción finalizada.')
      onSaved?.()
      onClose()
    } catch {
      toast.error('No se pudo finalizar la acción.')
    } finally {
      setSubmitting(false)
    }
  }

  const busy = submitting || loadingMeta || resolving
  const sessionOk = session?.status === 'active'
  const allowWrite = sessionOk || mode === 'edit'

  const endTimeFields = (
    <>
      <label className="nilo-mact-modal__check">
        <input
          type="checkbox"
          checked={hasEndTime}
          disabled={busy}
          onChange={(e) => setHasEndTime(e.target.checked)}
        />
        <span>Definir hora de fin</span>
      </label>
      {hasEndTime ? (
        <label>
          <span>Fin</span>
          <input
            type="datetime-local"
            value={endedAt}
            disabled={busy}
            onChange={(e) => setEndedAt(e.target.value)}
          />
        </label>
      ) : null}
    </>
  )

  const dialog = (
    <div className="nilo-mact-modal m3" role="dialog" aria-modal="true">
      <div className="nilo-mact-modal__backdrop" onClick={() => !busy && onClose()} />
      <div className="nilo-mact-modal__panel">
        <header className="nilo-mact-modal__head">
          <MaterialIcon name={mode === 'edit' ? 'edit' : 'bolt'} size={24} />
          <h2>{mode === 'edit' ? 'Editar acción' : 'Acción de monitorización'}</h2>
          <button type="button" className="nilo-mact-modal__close" onClick={onClose} disabled={busy}>
            <MaterialIcon name="close" size={22} />
          </button>
        </header>

        {!allowWrite ? (
          <p className="nilo-mact-modal__warn">Necesitas una sesión activa para registrar acciones.</p>
        ) : null}

        {mode === 'choose' && openActions.length > 0 && !actionToEdit ? (
          <div className="nilo-mact-modal__choose">
            <button type="button" className="nilo-mact-modal__choice" onClick={() => setMode('new')}>
              <MaterialIcon name="add_circle" size={28} />
              <span>Nueva acción</span>
            </button>
            <button type="button" className="nilo-mact-modal__choice" onClick={() => setMode('finish')}>
              <MaterialIcon name="done_all" size={28} />
              <span>Finalizar acción en curso</span>
              <small>{openActions.length} abierta(s)</small>
            </button>
          </div>
        ) : null}

        {mode === 'edit' && actionToEdit ? (
          <div className="nilo-mact-modal__form">
            <p className="nilo-mact-modal__type-ro">
              <strong>{editType?.name ?? `Tipo #${actionToEdit.action_type_id}`}</strong>
            </p>
            <label>
              <span>Inicio</span>
              <input
                type="datetime-local"
                value={startedAt}
                disabled={busy}
                onChange={(e) => setStartedAt(e.target.value)}
              />
            </label>
            {endTimeFields}
            <label>
              <span>Comentarios</span>
              <textarea
                rows={4}
                value={comments}
                disabled={busy}
                onChange={(e) => setComments(e.target.value)}
              />
            </label>
            <footer className="nilo-mact-modal__actions">
              <button type="button" className="nilo-mact-modal__btn--ghost" onClick={onClose} disabled={busy}>
                Cancelar
              </button>
              <button
                type="button"
                className="nilo-mact-modal__btn--primary"
                disabled={busy}
                onClick={() => void submitEdit()}
              >
                Guardar cambios
              </button>
            </footer>
          </div>
        ) : null}

        {mode === 'new' ? (
          <div className="nilo-mact-modal__form">
            <label>
              <span>Tipo de acción</span>
              <select
                value={typeId}
                disabled={busy}
                onChange={(e) => setTypeId(e.target.value ? Number(e.target.value) : '')}
              >
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              {selectedType?.description ? (
                <small className="nilo-mact-modal__hint">{selectedType.description}</small>
              ) : null}
            </label>
            <label>
              <span>Inicio</span>
              <input
                type="datetime-local"
                value={startedAt}
                disabled={busy}
                onChange={(e) => setStartedAt(e.target.value)}
              />
            </label>
            {endTimeFields}
            <label>
              <span>Comentarios{selectedType?.is_other ? ' (obligatorio)' : ''}</span>
              <textarea
                rows={3}
                value={comments}
                disabled={busy}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Detalle clínico…"
              />
            </label>
            <footer className="nilo-mact-modal__actions">
              {openActions.length > 0 ? (
                <button type="button" className="nilo-mact-modal__btn--ghost" onClick={() => setMode('choose')}>
                  Atrás
                </button>
              ) : null}
              <button
                type="button"
                className="nilo-mact-modal__btn--primary"
                disabled={busy || !allowWrite}
                onClick={() => void submitNew()}
              >
                Registrar
              </button>
            </footer>
          </div>
        ) : null}

        {mode === 'finish' ? (
          <div className="nilo-mact-modal__form">
            <label>
              <span>Acción en curso</span>
              <select
                value={finishActionId}
                disabled={busy}
                onChange={(e) => {
                  setFinishActionId(e.target.value)
                  setComments('')
                }}
              >
                {openActions.map((a) => {
                  const t = types.find((x) => x.id === a.action_type_id)
                  return (
                    <option key={a.id} value={a.id}>
                      {t?.name ?? `#${a.action_type_id}`} · {new Date(a.started_at).toLocaleString('es-ES')}
                    </option>
                  )
                })}
              </select>
            </label>
            {finishAction ? (
              <dl className="nilo-mact-modal__meta">
                <div>
                  <dt>Inicio</dt>
                  <dd>{new Date(finishAction.started_at).toLocaleString('es-ES')}</dd>
                </div>
                {finishAction.comments ? (
                  <div>
                    <dt>Comentarios</dt>
                    <dd>{finishAction.comments}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>Fin</dt>
                  <dd>Ahora ({new Date().toLocaleString('es-ES')})</dd>
                </div>
              </dl>
            ) : null}
            <label>
              <span>Comentarios al cerrar</span>
              <textarea
                rows={3}
                value={comments}
                disabled={busy}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Opcional…"
              />
            </label>
            <footer className="nilo-mact-modal__actions">
              <button type="button" className="nilo-mact-modal__btn--ghost" onClick={() => setMode('choose')}>
                Atrás
              </button>
              <button
                type="button"
                className="nilo-mact-modal__btn--primary"
                disabled={busy || !finishAction}
                onClick={() => void submitFinish()}
              >
                Finalizar ahora
              </button>
            </footer>
          </div>
        ) : null}
      </div>
    </div>
  )

  return createPortal(dialog, document.body)
}