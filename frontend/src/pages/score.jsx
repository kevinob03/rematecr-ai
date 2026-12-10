import { useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { api } from '../api/client.js'

const labels = {
  economy: 'Presupuesto',
  useAndLocation: 'Interés y ubicación',
  attributes: 'Atributos informados',
  dataCompleteness: 'Datos disponibles',
}

export function ScorePanel({ assetId }) {
  const [state, setState] = useState({ pending:false, result:null, error:null })
  const controllerRef = useRef(null)
  useEffect(() => () => controllerRef.current?.abort(), [])
  async function load() {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    const timeout = setTimeout(() => controller.abort(), 12_000)
    setState({ pending:true,result:null,error:null })
    try {
      const result = await api('/agents/score/' + encodeURIComponent(assetId), { signal: controller.signal })
      setState({ pending:false,result,error:null })
    } catch (error) {
      setState({ pending:false,result:null,error: controller.signal.aborted
        ? new Error('La evaluación tardó demasiado. Revisá la conexión e intentá de nuevo.')
        : error })
    } finally {
      clearTimeout(timeout)
      if (controllerRef.current === controller) controllerRef.current = null
    }
  }
  return <section className="card source-card stack">
    <div className="panel-heading"><span className="panel-icon"><Sparkles size={19} aria-hidden="true" /></span><h2>RemateScore</h2></div>
    <p>Afinidad preliminar según tu presupuesto e intereses y la evidencia disponible en la ficha. Los pesos son una propuesta; el resultado no representa rentabilidad ni seguridad del bien.</p>
    <div><button type="button" className="button secondary" disabled={state.pending} onClick={load}>
      {state.pending ? 'Evaluando…' : 'Consultar afinidad'}</button></div>
    {state.error && <p className="inline-error" role="alert">{state.error.message}</p>}
    {state.result && <div role="status" className="answer stack">
      <p><strong>{state.result.status === 'not_evaluable' ? 'Sin evidencia suficiente' : state.result.status === 'partial' ? `Afinidad parcial · ${state.result.score}/100` : `Afinidad preliminar · ${state.result.score}/100`}</strong></p>
      <small>{state.result.availableWeight}% del peso propuesto calculado · versión {state.result.version}</small>
      <dl className="totals-list">{state.result.breakdown.map(part => <div key={part.id}>
        <dt>{labels[part.id]} · {Math.round(part.weight * 100)}%</dt>
        <dd>{part.status === 'missing' ? 'Falta evidencia' : part.value + '/100'}</dd>
        <small>{part.evidence}</small>
      </div>)}</dl>
      <p>{state.result.explanation}</p>
    </div>}
  </section>
}
