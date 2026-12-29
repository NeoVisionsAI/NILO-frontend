import { useState } from 'react'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import type { Node, NodeWithApiKeyOut } from '@/types'
import { NodeApiKeyBadge } from './NodeApiKeyBadge'

interface NodeApiKeyControlsProps {
  node: Pick<Node, 'id' | 'name' | 'api_key_configured'>
  onRotate: () => Promise<NodeWithApiKeyOut>
  onRevealed: (payload: { apiKey: string; mode: 'rotate' }) => void
  /** Variante compacta para tabla admin. */
  compact?: boolean
  hideBadge?: boolean
}

export function NodeApiKeyControls({ node, onRotate, onRevealed, compact, hideBadge }: NodeApiKeyControlsProps) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const hasKey = Boolean(node.api_key_configured)
  const actionLabel = hasKey ? 'Rotar API key' : 'Generar API key'

  async function confirmRotate() {
    setBusy(true)
    try {
      const result = await onRotate()
      if (result.api_key) {
        onRevealed({ apiKey: result.api_key, mode: 'rotate' })
      }
    } finally {
      setBusy(false)
      setConfirmOpen(false)
    }
  }

  return (
    <>
      <div
        className={compact ? 'admin-row-actions' : undefined}
        style={compact ? undefined : { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-2)' }}
      >
        {!hideBadge ? <NodeApiKeyBadge configured={node.api_key_configured} /> : null}
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirmOpen(true)}>
          {actionLabel}
        </Button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={hasKey ? 'Rotar API key' : 'Generar API key'}
        message={
          hasKey
            ? `Se emitirá una nueva clave para «${node.name}» y la anterior dejará de ser válida. La nueva clave solo se mostrará una vez.`
            : `Se generará la primera API key para «${node.name}». Guárdala en el dispositivo nilo-node; no se volverá a mostrar.`
        }
        confirmLabel={hasKey ? 'Rotar clave' : 'Generar clave'}
        busy={busy}
        onConfirm={() => void confirmRotate()}
        onCancel={() => !busy && setConfirmOpen(false)}
      />
    </>
  )
}