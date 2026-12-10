import { AlertTriangle, CheckCircle2, ClipboardCheck, MapPin } from 'lucide-react'
import { useRemote } from '../api/useRemote.js'
import { Loading, Problem } from '../components/ui.jsx'

export function TechnicalReviewContent({ data }) {
  return <div className="technical-review" role="status">
    <div className="technical-completeness"><strong>{data.completeness}%</strong><span>información técnica disponible</span></div>
    {data.advantages.length ? <div><h3><CheckCircle2 size={16} aria-hidden="true" /> Puntos a favor</h3><ul>{data.advantages.map(item => <li key={item}>{item}</li>)}</ul></div> : null}
    {data.risks.length ? <div><h3><AlertTriangle size={16} aria-hidden="true" /> Riesgos o verificaciones</h3><ul>{data.risks.map(item => <li key={item}>{item}</li>)}</ul></div> : null}
    {data.descriptionFindings?.length ? <div className="technical-source-evidence"><h3>Señales encontradas en la descripción</h3>
      <ul>{data.descriptionFindings.map(finding => <li key={finding.id}><strong>{finding.label}:</strong> <q>{finding.quote}</q></li>)}</ul>
    </div> : null}
    {data.missing.length ? <div><h3><MapPin size={16} aria-hidden="true" /> Datos faltantes</h3><p>{data.missing.join(', ')}.</p></div> : null}
    <small>Fuente: {data.source}{data.sourceUrl ? <>{' · '}<a href={data.sourceUrl} target="_blank" rel="noreferrer">ver fuente</a></> : null}</small>
  </div>
}

export function TechnicalPanel({ assetId }) {
  const result = useRemote('/agents/technical/' + encodeURIComponent(assetId))
  return <section className="card source-card stack">
    <div className="panel-heading"><span className="panel-icon"><ClipboardCheck size={19} aria-hidden="true" /></span><h2>Análisis técnico</h2></div>
    <p>Resumen basado únicamente en la información publicada de esta ficha. No sustituye una inspección profesional.</p>
    {result.pending ? <Loading label="Analizando ficha" /> : result.error ? <Problem error={result.error} retry={result.retry} /> : <TechnicalReviewContent data={result.data} />}
  </section>
}
