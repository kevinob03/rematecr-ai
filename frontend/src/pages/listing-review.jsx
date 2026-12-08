import { useState } from 'react'
import { BadgeCheck, Check, MapPin, X } from 'lucide-react'
import { api } from '../api/client.js'
import { useRemote } from '../api/useRemote.js'
import { CATEGORY, money } from '../app/format.js'
import { Empty, Loading, PageHeading, Pagination, Problem } from '../components/ui.jsx'

function SubmissionCard({ submission, refresh }) {
  const [reason,setReason] = useState('')
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  const details = submission.details || {}
  async function decide(action) {
    setBusy(true)
    setMessage('')
    try {
      await api(`/listing-submissions/${submission.id}`,{method:'PATCH',body:{action,...(action==='reject'?{reason}:{} )}})
      setMessage(action==='approve'?'Publicación aprobada y visible en el catálogo.':'Publicación rechazada; las fotos pendientes se eliminaron.')
      refresh()
    } catch (error) { setMessage(error.message || 'No se pudo procesar la publicación.') }
    finally { setBusy(false) }
  }
  const location=details.location
  const detailEntries=Object.entries(details).filter(([key,value])=>key!=='location'&&key!=='fictitious'&&value!==undefined&&value!==null&&value!=='')
  return <article className="card listing-review-card">
    <div className="listing-review-head"><div><span className="eyebrow">{CATEGORY[submission.category]} · pendiente de revisión</span><h2>{submission.title}</h2></div><strong>{money(submission.price)}</strong></div>
    <p>{submission.summary}</p>
    {location?<p className="review-location"><MapPin size={15} aria-hidden="true" /> {[location.district,location.canton,location.province].filter(Boolean).join(', ')}</p>:null}
    <dl className="review-detail-list">{detailEntries.map(([key,value])=><div key={key}><dt>{key.replace(/([A-Z])/g,' $1')}</dt><dd>{Array.isArray(value)?value.join(', '):String(value)}</dd></div>)}</dl>
    <div className="review-contact"><strong>Contacto que se publicará</strong><span>{submission.contactName} · {submission.contactPhone} ({submission.contactMethod==='whatsapp'?'WhatsApp':'llamada'}) · {submission.contactEmail}</span></div>
    <div className="review-photo-grid">{(submission.imageIds||[]).map((imageId,index)=><figure key={imageId}><img src={`/api/v1/listing-submissions/${submission.id}/images/${imageId}`} alt={`Foto ${index+1} enviada para ${submission.title}`} loading="lazy"/><figcaption>{index===0?'Portada':`Foto ${index+1}`}</figcaption></figure>)}</div>
    {message?<p className="review-message" role="status">{message}</p>:null}
    <div className="review-actions">
      <button className="button primary" type="button" disabled={busy} onClick={()=>decide('approve')}><Check size={16} aria-hidden="true"/> Aprobar publicación</button>
      <label className="field review-reason"><span>Motivo de rechazo</span><input value={reason} onChange={event=>setReason(event.target.value)} maxLength={500} placeholder="Obligatorio para rechazar" /></label>
      <button className="button secondary" type="button" disabled={busy||reason.trim().length<1} onClick={()=>decide('reject')}><X size={16} aria-hidden="true"/> Rechazar</button>
    </div>
  </article>
}

export function ListingReviewPage() {
  const [page,setPage] = useState(1)
  const remote = useRemote(`/listing-submissions/pending?page=${page}&limit=20`)
  return <>
    <PageHeading title="Publicaciones recibidas">Revisá los datos y las imágenes antes de aprobar una ficha pública.</PageHeading>
    <section className="listing-review-guidance"><BadgeCheck size={18} aria-hidden="true"/><p>La aprobación confirma que la ficha está completa y que se aceptaron las autorizaciones. No certifica la exactitud legal o registral del bien.</p></section>
    {remote.pending?<Loading label="Cargando publicaciones pendientes"/>:remote.error?<Problem error={remote.error} retry={remote.retry}/>:remote.data.items.length?
      <div className="stack">{remote.data.items.map(submission=><SubmissionCard key={submission.id} submission={submission} refresh={remote.retry}/>)}<Pagination page={page} nextPage={remote.data.nextPage} onChange={setPage}/></div>:
      <Empty title="No hay publicaciones pendientes">Las fichas nuevas aparecerán aquí hasta que una persona administradora las revise.</Empty>}
  </>
}
