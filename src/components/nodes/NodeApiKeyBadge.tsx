import { Badge } from '@/components/ui/Badge'

interface NodeApiKeyBadgeProps {
  configured?: boolean | null
}

/** Estado de API key del nodo (sin mostrar el secreto). */
export function NodeApiKeyBadge({ configured }: NodeApiKeyBadgeProps) {
  if (configured) {
    return <Badge tone="success">Clave configurada</Badge>
  }
  return <Badge tone="warning">Sin clave</Badge>
}