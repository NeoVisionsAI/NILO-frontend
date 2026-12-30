import { Link } from 'react-router-dom'
import { NILO_LOGO_ALT, niloLogoUrl } from '@/assets/brand/logo'
import './Brand.css'

interface BrandProps {
  compact?: boolean
  /** Si se indica, el logotipo enlaza a la pantalla inicial del rol. */
  homeTo?: string
}

/** Logotipo de NILO reutilizable. */
export function Brand({ compact = false, homeTo }: BrandProps) {
  const inner = (
    <>
      <img
        src={niloLogoUrl}
        alt={compact ? '' : NILO_LOGO_ALT}
        className="nilo-brand__logo"
        width={32}
        height={32}
        decoding="async"
      />
      {!compact && <span className="nilo-brand__name">NILO</span>}
    </>
  )

  if (homeTo) {
    return (
      <Link to={homeTo} className="nilo-brand nilo-brand--link" aria-label="Ir al inicio">
        {inner}
      </Link>
    )
  }

  return <div className="nilo-brand">{inner}</div>
}