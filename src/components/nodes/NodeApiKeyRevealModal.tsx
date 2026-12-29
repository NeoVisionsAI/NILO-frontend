import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { MaterialIcon } from '@/components/ui/MaterialIcon'
import { toast } from '@/lib/toast'
import './NodeApiKeyRevealModal.css'

interface NodeApiKeyRevealModalProps {
  open: boolean
  nodeName: string
  apiKey: string
  /** Alta vs rotación (texto del aviso). */
  mode?: 'create' | 'rotate'
  onClose: () => void
}

export function NodeApiKeyRevealModal({
  open,
  nodeName,
  apiKey,
  mode = 'create',
  onClose,
}: NodeApiKeyRevealModalProps) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) {
      setCopied(false)
      return
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  if (!open) return null

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(apiKey)
      setCopied(true)
      toast.success('API key copiada al portapapeles.')
    } catch {
      toast.error('No se pudo copiar. Selecciona el texto manualmente.')
    }
  }

  const title = mode === 'rotate' ? 'Nueva API key del nodo' : 'API key del nodo'

  const dialog = (
    <div className="nilo-nk-modal" role="dialog" aria-modal="true" aria-labelledby="nilo-nk-modal-title">
      <div className="nilo-nk-modal__backdrop" onClick={onClose} />
      <div className="nilo-nk-modal__panel">
        <header className="nilo-nk-modal__head">
          <span className="nilo-nk-modal__icon" aria-hidden>
            <MaterialIcon name="vpn_key" size={24} />
          </span>
          <div>
            <h2 id="nilo-nk-modal-title" className="nilo-nk-modal__title">
              {title}
            </h2>
            <p className="nilo-nk-modal__subtitle">{nodeName}</p>
          </div>
        </header>

        <p className="nilo-nk-modal__warn">
          <MaterialIcon name="warning" size={20} />
          Esta clave <strong>no se volverá a mostrar</strong>. Cópiala y configúrala en el dispositivo{' '}
          <strong>nilo-node</strong>. La sesión web sigue usando JWT de login.
        </p>

        <div className="nilo-nk-modal__key-wrap">
          <code className="nilo-nk-modal__key">{apiKey}</code>
          <button type="button" className="nilo-nk-modal__copy" onClick={() => void copyKey()}>
            <MaterialIcon name={copied ? 'check' : 'content_copy'} size={20} />
            {copied ? 'Copiada' : 'Copiar'}
          </button>
        </div>

        <footer className="nilo-nk-modal__actions">
          <button type="button" className="nilo-nk-modal__btn" onClick={onClose}>
            Entendido, ya la guardé
          </button>
        </footer>
      </div>
    </div>
  )

  return createPortal(dialog, document.body)
}