import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { MaterialIcon } from '@/components/ui/MaterialIcon'
import { ROOT_PATHS } from '@/router/paths'
import { COUNTRIES } from '@/constants/countries'
import { fileToDataURL } from '@/lib/fileToDataURL'
import { toast } from '@/lib/toast'
import type { PatientSex, PatientType } from '@/types'
import { patientProfileToInput } from '@/types'
import { useClinicalData } from '../../context/ClinicalDataContext'
import '../AddPatient/AddPatientPage.css'

const PATIENT_TYPES: { value: PatientType; label: string }[] = [
  { value: 'adult', label: 'Adulto' },
  { value: 'child', label: 'Niño' },
  { value: 'neonate', label: 'Neonato' },
  { value: 'other', label: 'Otro' },
]

const SEX_OPTIONS: { value: PatientSex; label: string }[] = [
  { value: 'male', label: 'Hombre' },
  { value: 'female', label: 'Mujer' },
]

export function EditPatientPage() {
  const { patientId = '' } = useParams()
  const navigate = useNavigate()
  const { patients, updatePatient } = useClinicalData()
  const patient = patients.find((p) => p.id === patientId)
  const profile = patient?.patient_profile

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(patient?.photo ?? null)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function handlePhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    if (!patient || !profile) return
    e.preventDefault()
    const fd = new FormData(e.currentTarget)

    const name = (fd.get('first_name') ?? '').toString().trim()
    const lastname = (fd.get('last_name') ?? '').toString().trim()
    const email = (fd.get('email') ?? '').toString().trim()
    const password = (fd.get('password') ?? '').toString()
    const typePatient = (fd.get('patient_type') ?? '').toString() as PatientType
    const sex = (fd.get('sex') ?? '').toString() as PatientSex

    if (!name || !lastname || !email || !typePatient || !sex) {
      toast.error('Completa los campos obligatorios.')
      return
    }

    const birthdate = (fd.get('dob') ?? '').toString().trim()
    const addressRaw = (fd.get('address') ?? '').toString().trim()
    const city = (fd.get('city') ?? '').toString().trim()
    const address = [addressRaw, city].filter(Boolean).join(', ')
    const zip = (fd.get('zip') ?? '').toString().trim()
    const country = (fd.get('country') ?? '').toString().trim()
    const phone = (fd.get('phone') ?? '').toString().trim()

    const relativeName = (fd.get('relative_name') ?? '').toString().trim()
    const relativePhone = (fd.get('family_phone') ?? '').toString().trim()
    const relativeEmail = (fd.get('family_email') ?? '').toString().trim()
    const relativeContact = relativePhone || relativeEmail
    const relativeAddress = [
      (fd.get('family_address') ?? '').toString().trim(),
      (fd.get('family_zip') ?? '').toString().trim(),
      (fd.get('family_city') ?? '').toString().trim(),
    ]
      .filter(Boolean)
      .join(', ')

    const medicalRecord = (fd.get('medical_record_number') ?? '').toString().trim()
    const room = (fd.get('room') ?? '').toString().trim()
    const bed = (fd.get('bed') ?? '').toString().trim()
    const notes = (fd.get('notes') ?? '').toString().trim()

    let photo: string | undefined
    if (photoFile) {
      try {
        photo = await fileToDataURL(photoFile)
      } catch {
        toast.error('No se pudo procesar la foto.')
        return
      }
    }

    const profileInput = {
      ...patientProfileToInput(profile),
      type_patient: typePatient,
      monitoring_active: profile.monitoring_active,
      sex,
      medical_record_number: medicalRecord || undefined,
      room: room || undefined,
      bed: bed || undefined,
      notes: notes || undefined,
      relative_name: relativeName || undefined,
      relative_contact: relativeContact || undefined,
      relative_address: relativeAddress || undefined,
    }

    setSubmitting(true)
    try {
      await updatePatient(patient.id, {
        name,
        lastname,
        email,
        ...(password ? { password } : {}),
        ...(birthdate ? { birthdate } : {}),
        ...(photo ? { photo } : {}),
        ...(address ? { address } : {}),
        ...(zip ? { zip } : {}),
        ...(country ? { country } : {}),
        ...(phone ? { phone } : {}),
        patient_profile: profileInput,
      })
      toast.success('Paciente actualizado.')
      navigate(`${ROOT_PATHS.doctor}/pacientes/${patient.id}`)
    } catch {
      /* toast API */
    } finally {
      setSubmitting(false)
    }
  }

  if (!patient || !profile) {
    return (
      <div className="nilo-addp">
        <p className="nilo-addp__subtitle">Paciente no encontrado.</p>
        <button type="button" className="nilo-addp__btn nilo-addp__btn--ghost" onClick={() => navigate(ROOT_PATHS.doctor)}>
          Volver al resumen
        </button>
      </div>
    )
  }

  return (
    <div className="nilo-addp">
      <header className="nilo-addp__header">
        <h1 className="nilo-addp__title">Editar paciente</h1>
        <p className="nilo-addp__subtitle">Actualiza los datos del paciente monitorizado.</p>
      </header>

      <div className="nilo-addp__grid">
        <div className="nilo-addp__form-col">
          <div className="nilo-addp__card">
            <form className="nilo-addp__form" onSubmit={handleSubmit} key={patient.id}>
              <section className="nilo-addp__photo-section">
                <div className="nilo-addp__photo">
                  <button type="button" className="nilo-addp__photo-drop" onClick={() => fileInputRef.current?.click()}>
                    {photoPreview ? (
                      <img src={photoPreview} alt="" />
                    ) : (
                      <>
                        <MaterialIcon name="add_a_photo" size={36} />
                        <span>Foto</span>
                      </>
                    )}
                  </button>
                  <input ref={fileInputRef} type="file" accept="image/*" className="nilo-addp__photo-input" onChange={handlePhotoChange} />
                </div>
              </section>

              <section className="nilo-addp__fields">
                <div className="nilo-addp__field">
                  <label htmlFor="first_name">Nombre</label>
                  <input id="first_name" name="first_name" defaultValue={patient.name} required />
                </div>
                <div className="nilo-addp__field">
                  <label htmlFor="last_name">Apellidos</label>
                  <input id="last_name" name="last_name" defaultValue={patient.lastname} required />
                </div>
                <div className="nilo-addp__field">
                  <label htmlFor="dob">Fecha nacimiento</label>
                  <input id="dob" name="dob" type="date" defaultValue={patient.birthdate?.slice(0, 10) ?? ''} />
                </div>
                <div className="nilo-addp__field">
                  <label htmlFor="sex">Sexo</label>
                  <select id="sex" name="sex" defaultValue={profile.sex ?? ''} required>
                    {SEX_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="nilo-addp__field">
                  <label htmlFor="patient_type">Tipo</label>
                  <select id="patient_type" name="patient_type" defaultValue={profile.type_patient} required>
                    {PATIENT_TYPES.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="nilo-addp__field">
                  <label htmlFor="medical_record_number">NHC</label>
                  <input id="medical_record_number" name="medical_record_number" defaultValue={profile.medical_record_number ?? ''} />
                </div>
              </section>

              <section className="nilo-addp__section">
                <h3 className="nilo-addp__section-title">Cuenta</h3>
                <div className="nilo-addp__fields">
                  <div className="nilo-addp__field">
                    <label htmlFor="email">Email</label>
                    <input id="email" name="email" type="email" defaultValue={patient.email} required />
                  </div>
                  <div className="nilo-addp__field">
                    <label htmlFor="password">Nueva contraseña (opcional)</label>
                    <input id="password" name="password" type="password" autoComplete="new-password" />
                  </div>
                </div>
              </section>

              <section className="nilo-addp__section">
                <h3 className="nilo-addp__section-title">Ubicación clínica</h3>
                <div className="nilo-addp__fields">
                  <div className="nilo-addp__field">
                    <label htmlFor="room">Habitación</label>
                    <input id="room" name="room" defaultValue={profile.room ?? ''} />
                  </div>
                  <div className="nilo-addp__field">
                    <label htmlFor="bed">Cama</label>
                    <input id="bed" name="bed" defaultValue={profile.bed ?? ''} />
                  </div>
                  <div className="nilo-addp__field nilo-addp__field--full">
                    <label htmlFor="notes">Notas</label>
                    <input id="notes" name="notes" defaultValue={profile.notes ?? ''} />
                  </div>
                </div>
              </section>

              <section className="nilo-addp__section">
                <h3 className="nilo-addp__section-title">Contacto</h3>
                <div className="nilo-addp__fields">
                  <div className="nilo-addp__field">
                    <label htmlFor="phone">Teléfono</label>
                    <input id="phone" name="phone" defaultValue={patient.phone ?? ''} />
                  </div>
                  <div className="nilo-addp__field nilo-addp__field--full">
                    <label htmlFor="address">Dirección</label>
                    <input id="address" name="address" defaultValue={patient.address ?? ''} />
                  </div>
                  <div className="nilo-addp__field">
                    <label htmlFor="city">Ciudad</label>
                    <input id="city" name="city" defaultValue="" />
                  </div>
                  <div className="nilo-addp__field">
                    <label htmlFor="zip">CP</label>
                    <input id="zip" name="zip" defaultValue={patient.zip ?? ''} />
                  </div>
                  <div className="nilo-addp__field nilo-addp__field--full">
                    <label htmlFor="country">País</label>
                    <select id="country" name="country" defaultValue={patient.country ?? ''}>
                      <option value="">—</option>
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </section>

              <section className="nilo-addp__section">
                <h3 className="nilo-addp__section-title">Familiar</h3>
                <div className="nilo-addp__fields">
                  <div className="nilo-addp__field nilo-addp__field--full">
                    <label htmlFor="relative_name">Nombre</label>
                    <input id="relative_name" name="relative_name" defaultValue={profile.relative_name ?? ''} />
                  </div>
                  <div className="nilo-addp__field">
                    <label htmlFor="family_phone">Teléfono</label>
                    <input id="family_phone" name="family_phone" defaultValue={profile.relative_contact ?? ''} />
                  </div>
                </div>
              </section>

              <div className="nilo-addp__actions">
                <button type="button" className="nilo-addp__btn nilo-addp__btn--ghost" onClick={() => navigate(-1)} disabled={submitting}>
                  Cancelar
                </button>
                <button type="submit" className="nilo-addp__btn nilo-addp__btn--primary" disabled={submitting}>
                  <MaterialIcon name="save" size={18} />
                  {submitting ? 'Guardando…' : 'Actualizar'}
                </button>
              </div>
            </form>
          </div>
        </div>
        <aside className="nilo-addp__aside" aria-hidden="true" />
      </div>
    </div>
  )
}