import { DashboardLayout } from '@/layouts/DashboardLayout'
import { ROOT_PATHS } from '@/router/paths'
import { patientNav } from './navigation'

/** Carcasa del área del Paciente (reutiliza DashboardLayout). */
export function PatientLayout() {
  return (
    <DashboardLayout
      navItems={patientNav}
      sectionLabel="Mi espacio"
      headerTitle="NILO"
      brandHomeTo={ROOT_PATHS.patient}
    />
  )
}
