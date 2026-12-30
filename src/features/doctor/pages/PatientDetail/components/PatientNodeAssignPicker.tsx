import { useEffect, useMemo, useRef, useState } from 'react'
import { MaterialIcon } from '@/components/ui/MaterialIcon'
import type { Node } from '@/types'
import './PatientNodeAssignPicker.css'

interface PatientNodeAssignPickerProps {
  nodes: Node[]
  value: string
  disabled?: boolean
  assigning?: boolean
  onSelect: (nodeId: string | null) => void
}

export function PatientNodeAssignPicker({
  nodes,
  value,
  disabled = false,
  assigning = false,
  onSelect,
}: PatientNodeAssignPickerProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const wrapRef = useRef<HTMLDivElement>(null)

  const selected = useMemo(() => nodes.find((n) => n.id === value), [nodes, value])

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  useEffect(() => {
    if (!open) return
    function onPointerDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as HTMLElement)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [open])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return nodes
    return nodes.filter((n) =>
      [n.name, n.mac_address, n.location, n.city, n.ddns].filter(Boolean).join(' ').toLowerCase().includes(q),
    )
  }, [nodes, query])

  function pick(nodeId: string | null) {
    onSelect(nodeId)
    setOpen(false)
  }

  const hasSelection = Boolean(value)

  return (
    <div
      ref={wrapRef}
      className={`nilo-pnode-pick${hasSelection ? ' nilo-pnode-pick--selected' : ''}${open ? ' nilo-pnode-pick--open' : ''}`}
    >
      <button
        type="button"
        className="nilo-pnode-pick__trigger"
        disabled={disabled || assigning}
        aria-expanded={open}
        aria-haspopup="listbox"
        title={disabled ? 'No se puede cambiar el nodo mientras monitorizas' : 'Nodo NILO asignado'}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="nilo-pnode-pick__icon-wrap" aria-hidden>
          <MaterialIcon name="hub" size={20} />
        </span>
        <span className="nilo-pnode-pick__label">
          {assigning ? 'Guardando…' : selected?.name ?? 'Asignar nodo NILO'}
        </span>
        {selected?.mac_address && (
          <span className="nilo-pnode-pick__meta">{selected.mac_address}</span>
        )}
        <MaterialIcon name="expand_more" size={20} className="nilo-pnode-pick__chev" />
      </button>

      {open && !disabled && (
        <div className="nilo-pnode-pick__panel" role="listbox" aria-label="Nodos disponibles">
          <div className="nilo-pnode-pick__toolbar">
            <MaterialIcon name="search" size={18} />
            <input
              type="search"
              placeholder="Buscar nodo…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>
          <div className="nilo-pnode-pick__list m3-scroll">
            <button
              type="button"
              className={`nilo-pnode-pick__row${!value ? ' nilo-pnode-pick__row--on' : ''}`}
              onClick={() => pick(null)}
            >
              <span className="nilo-pnode-pick__row-icon nilo-pnode-pick__row-icon--muted">
                <MaterialIcon name="block" size={20} />
              </span>
              <span className="nilo-pnode-pick__row-text">
                <span className="nilo-pnode-pick__row-title">Sin nodo</span>
                <span className="nilo-pnode-pick__row-sub">No se puede monitorizar</span>
              </span>
            </button>
            {filtered.length === 0 ? (
              <p className="nilo-pnode-pick__empty">Ningún nodo coincide con la búsqueda.</p>
            ) : (
              filtered.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  role="option"
                  aria-selected={n.id === value}
                  className={`nilo-pnode-pick__row${n.id === value ? ' nilo-pnode-pick__row--on' : ''}`}
                  onClick={() => pick(n.id)}
                >
                  <span className="nilo-pnode-pick__row-icon">
                    <MaterialIcon name="router" size={20} />
                  </span>
                  <span className="nilo-pnode-pick__row-text">
                    <span className="nilo-pnode-pick__row-title">{n.name}</span>
                    <span className="nilo-pnode-pick__row-sub">
                      {[n.location, n.mac_address].filter(Boolean).join(' · ') || 'Nodo edge'}
                    </span>
                  </span>
                  {n.api_key_configured && (
                    <span className="nilo-pnode-pick__badge" title="API key configurada">
                      <MaterialIcon name="vpn_key" size={16} />
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}