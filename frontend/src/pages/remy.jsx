import {useState} from 'react'
import {Link} from 'react-router-dom'
import {api} from '../api/client.js'
import {money} from '../app/format.js'
import {PageHeading} from '../components/ui.jsx'
import {TechnicalReviewContent} from './technical.jsx'

export function RemyPage(){
  const [busy,setBusy]=useState(false)
  const [answer,setAnswer]=useState(null)
  const [error,setError]=useState('')

  async function ask(query,assetId){
    setBusy(true);setError('');setAnswer(null)
    try{
      setAnswer(await api('/agents/remy',{method:'POST',body:{query,...(assetId?{assetId}:{})}}))
    }catch(problem){setError(problem.message)}
    finally{setBusy(false)}
  }

  function submit(event){
    event.preventDefault()
    ask(new FormData(event.currentTarget).get('query'))
  }

  const analysis=answer?.analysis
  return <><PageHeading title="Remy">Buscá un bien o pedile una revisión de su ficha publicada.</PageHeading>
    <form className="card form-card stack" onSubmit={submit}>
      <label className="field">¿Qué necesitás revisar?<textarea name="query" required minLength={2} maxLength={500} rows={3} /></label>
      <small>Podés pedir una revisión técnica y financiera por nombre, código o ubicación. Remy usa la ficha del catálogo y no sustituye una inspección profesional.</small>
      <div><button className="button primary" disabled={busy}>{busy?'Revisando…':'Consultar a Remy'}</button></div>
    </form>
    {error&&<p className="inline-error" role="alert">{error}</p>}

    {answer&&!analysis&&<section className="card form-card stack" role="status">
      <p>{answer.message}</p>
      {answer.path&&<Link className="button secondary" to={answer.path}>Abrir esta sección</Link>}
      {answer.items?.length>0&&<ul className="remy-items">{answer.items.map(item=><li key={item.id}>
        <div><Link to={'/bienes/'+item.id}>{item.title}</Link><small>{item.category==='property'?'Inmueble':'Vehículo'} · {money(item.price)} · {item.source}</small></div>
        <button className="button secondary" type="button" disabled={busy} onClick={()=>ask('Revisá la descripción, ubicación, datos técnicos y costos publicados de este bien.',item.id)}>
          {busy?'Revisando…':'Analizar este bien'}
        </button>
      </li>)}</ul>}
    </section>}

    {analysis&&<section className="card form-card stack remy-analysis" role="status">
      <header className="stack">
        <span className="eyebrow">Revisión coordinada · AG-06 y AG-09</span>
        <h2>{analysis.asset.title}</h2>
        <p>{answer.message}</p>
      </header>
      <div className="remy-asset-facts">
        <div><span>Precio publicado</span><strong>{money(analysis.asset.price)}</strong></div>
        {analysis.asset.location&&<div><span>Ubicación informada</span><strong>{analysis.asset.location}</strong></div>}
        <div><span>Fuente</span><strong>{analysis.asset.source||'Sin fuente identificada'}</strong></div>
      </div>

      <section className="remy-agent-result stack">
        <h3>Análisis financiero · AG-06</h3>
        {analysis.financial.status==='succeeded'
          ? <><p>{analysis.financial.explanation}</p>
            {analysis.financial.sourceNotes?.length>0&&<div className="remy-financial-notes">
              <h4>Importes mencionados por la fuente, fuera del total</h4>
              <p>La ficha los presenta como aproximados o sujetos a condiciones; por eso no se suman automáticamente.</p>
              <ul>{analysis.financial.sourceNotes.map(note=><li key={note.id}>
                <strong>{note.label}: {money(note.amount)}</strong>
                <small>{note.frequency==='monthly'?'Referencia mensual':'Referencia publicada'} · {note.status==='approximate'?'aproximado':'condicionado'}</small>
                {note.quote&&<details><summary>Ver texto de origen</summary><q>{note.quote}</q></details>}
              </li>)}</ul>
            </div>}
            {analysis.financial.model&&<small>Proveedor/modelo: {analysis.financial.model}</small>}
          </>
          : <p role="alert">{analysis.financial.message}</p>}
      </section>

      <section className="remy-agent-result stack">
        <h3>Análisis técnico · AG-09</h3>
        {analysis.technical.status==='succeeded'
          ? <TechnicalReviewContent data={analysis.technical.data}/>
          : <p role="alert">{analysis.technical.message}</p>}
      </section>

      {analysis.asset.description&&<details className="remy-description">
        <summary>Descripción que se revisó</summary>
        <p>{analysis.asset.description}</p>
      </details>}
      {analysis.asset.sourceUrl&&<a className="button secondary" href={analysis.asset.sourceUrl} target="_blank" rel="noreferrer">Abrir ficha de origen</a>}
      <small>Resultado parcial si faltan datos de la publicación. No es tasación, inspección, asesoría financiera ni recomendación de compra.</small>
    </section>}
  </>
}
