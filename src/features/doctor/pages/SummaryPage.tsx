import { useEffect, useMemo, useState } from 'react'
import Plot from 'react-plotly.js'
import { MaterialIcon } from '@/components/ui/MaterialIcon'
import { sessionDurationHours } from '@/lib/explore-time'
import { clinicalPatientService } from '@/services/clinical-patient.service'
import { monitoringSessionService } from '@/services/monitoring-session.service'
import { useClinicalData } from '../context/ClinicalDataContext'
import './SummaryPage.css'

interface AggregatedTotals {
  sessionCount: number
  monitoringHours: number
  dataPoints: number
  loading: boolean
}

function StatTile({
  label,
  value,
  icon,
  accent,
}: {
  label: string
  value: string | number
  icon: string
  accent?: string
}) {
  return (
    <div className="nilo-summary__tile" style={accent ? { borderColor: accent } : undefined}>
      <span className="nilo-summary__tile-icon" aria-hidden>
        <MaterialIcon name={icon} size={26} />
      </span>
      <span className="nilo-summary__tile-val">{value}</span>
      <span className="nilo-summary__tile-lbl">{label}</span>
    </div>
  )
}

export function SummaryPage() {
  const { patients, nodes, monitoringActive, loading: ctxLoading } = useClinicalData()
  const [totals, setTotals] = useState<AggregatedTotals>({
    sessionCount: 0,
    monitoringHours: 0,
    dataPoints: 0,
    loading: true,
  })

  const monitoredCount = useMemo(
    () => patients.filter((p) => p.patient_profile?.monitoring_active).length,
    [patients],
  )

  const nodesWithKey = useMemo(() => nodes.filter((n) => n.api_key_configured).length, [nodes])

  const nodesRecent = useMemo(() => {
    const dayAgo = Date.now() - 86_400_000
    return nodes.filter((n) => {
      const ts = n.last_update ? new Date(n.last_update).getTime() : NaN
      return !Number.isNaN(ts) && ts >= dayAgo
    }).length
  }, [nodes])

  useEffect(() => {
    let cancelled = false
    setTotals((t) => ({ ...t, loading: true }))
    void (async () => {
      const sample = patients.slice(0, 24)
      let sessionCount = 0
      let monitoringHours = 0
      let dataPoints = 0
      await Promise.all(
        sample.map(async (user) => {
          try {
            const clinical = await clinicalPatientService.resolveByUserId(user.id)
            if (!clinical?.id) return
            const sessions = await monitoringSessionService.list({
              patient_id: clinical.id,
              limit: 80,
            })
            sessionCount += sessions.length
            monitoringHours += sessions.reduce((acc, s) => acc + sessionDurationHours(s), 0)
            const overviews = await Promise.all(
              sessions.slice(0, 12).map((s) => monitoringSessionService.overview(s.id, { silent: true }).catch(() => null)),
            )
            overviews.forEach((o) => {
              if (!o) return
              dataPoints +=
                o.audio_clips +
                o.video_segments +
                o.physiological_readings +
                o.landmarks_batches +
                o.pain_events +
                o.text_notes
            })
          } catch {
            /* omitir paciente */
          }
        }),
      )
      if (!cancelled) {
        setTotals({ sessionCount, monitoringHours, dataPoints, loading: false })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [patients])

  const patientMix = useMemo(() => {
    const on = monitoredCount
    const off = Math.max(0, patients.length - on)
    return { on, off }
  }, [monitoredCount, patients.length])

  const hoursLabel =
    totals.monitoringHours >= 10
      ? `${totals.monitoringHours.toFixed(0)} h`
      : `${totals.monitoringHours.toFixed(1)} h`

  return (
    <div className="nilo-summary">
      <header className="nilo-summary__hero">
        <div>
          <h1>Resumen clínico</h1>
          <p>Vista general de pacientes, monitorización, nodos y datos recogidos.</p>
        </div>
        {ctxLoading || totals.loading ? (
          <span className="nilo-summary__loading">Actualizando métricas…</span>
        ) : null}
      </header>

      <div className="nilo-summary__grid">
        <StatTile label="Pacientes totales" value={patients.length} icon="groups" />
        <StatTile label="Monitorizados ahora" value={monitoringActive.length} icon="monitor_heart" accent="#0f766e" />
        <StatTile label="Sesiones (muestra)" value={totals.sessionCount} icon="history" />
        <StatTile label="Horas de sesión" value={hoursLabel} icon="schedule" />
        <StatTile label="Nodos NILO" value={nodes.length} icon="hub" />
        <StatTile label="Nodos activos 24 h" value={nodesRecent} icon="router" accent="#7c3aed" />
        <StatTile label="Puntos de datos" value={totals.dataPoints.toLocaleString('es-ES')} icon="database" />
        <StatTile label="Nodos con API key" value={nodesWithKey} icon="vpn_key" />
      </div>

      <div className="nilo-summary__charts">
        <div className="nilo-summary__chart-card">
          <h2>Monitorización</h2>
          <Plot
            data={[
              {
                type: 'pie',
                hole: 0.55,
                labels: ['Monitorizados', 'En reposo'],
                values: [patientMix.on, patientMix.off],
                marker: { colors: ['#0d9488', '#cbd5e1'] },
                textinfo: 'label+percent',
              },
            ]}
            layout={{
              height: 280,
              margin: { t: 8, b: 8, l: 8, r: 8 },
              showlegend: false,
              paper_bgcolor: 'transparent',
              plot_bgcolor: 'transparent',
            }}
            config={{ displayModeBar: false, responsive: true }}
            style={{ width: '100%' }}
          />
        </div>

        <div className="nilo-summary__chart-card">
          <h2>Infraestructura edge</h2>
          <Plot
            data={[
              {
                type: 'bar',
                x: ['Nodos', 'Activos 24 h', 'API key'],
                y: [nodes.length, nodesRecent, nodesWithKey],
                marker: { color: ['#6366f1', '#22c55e', '#f59e0b'] },
              },
            ]}
            layout={{
              height: 280,
              margin: { t: 16, b: 48, l: 40, r: 8 },
              paper_bgcolor: 'transparent',
              plot_bgcolor: 'transparent',
              yaxis: { title: '' },
            }}
            config={{ displayModeBar: false, responsive: true }}
            style={{ width: '100%' }}
          />
        </div>

        <div className="nilo-summary__chart-card nilo-summary__chart-card--wide">
          <h2>Actividad de datos (estimación)</h2>
          <Plot
            data={[
              {
                type: 'bar',
                orientation: 'h',
                y: ['Sesiones', 'Horas', 'Registros'],
                x: [totals.sessionCount, totals.monitoringHours, totals.dataPoints],
                marker: { color: '#2563eb' },
              },
            ]}
            layout={{
              height: 260,
              margin: { t: 12, b: 32, l: 90, r: 16 },
              paper_bgcolor: 'transparent',
              plot_bgcolor: 'transparent',
            }}
            config={{ displayModeBar: false, responsive: true }}
            style={{ width: '100%' }}
          />
          <p className="nilo-summary__footnote">
            Horas y registros calculados sobre una muestra de pacientes con perfil clínico vinculado.
          </p>
        </div>
      </div>
      <div className="nilo-summary__dots" aria-hidden="true" />
    </div>
  )
}