import { DashboardLayout } from '@/layouts/DashboardLayout'
import { ROOT_PATHS } from '@/router/paths'
import { nurseNav } from './navigation'

/** Carcasa del área de Enfermería (reutiliza DashboardLayout). */
export function NurseLayout() {
  return (
    <DashboardLayout
      navItems={nurseNav}
      sectionLabel="Enfermería"
      headerTitle="NILO"
      brandHomeTo={ROOT_PATHS.nurse}
    />
  )
}
