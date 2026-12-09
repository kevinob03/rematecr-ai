import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import { useRemote } from '../api/useRemote.js'
import { useSession } from '../app/session.jsx'
import { BuyerPreferences } from './preferences.jsx'
import { BackLink, Loading, PageHeading, Problem } from '../components/ui.jsx'

const flows = {
  register: { title: 'Crear cuenta', action: 'Crear cuenta de comprador', endpoint: '/auth/register', done: 'Podés ingresar con tu correo y contraseña. Si ya tenías cuenta, usá tu contraseña anterior.' },
  recover: { title: 'Recuperar acceso', action: 'Solicitar enlace', endpoint: '/auth/recover', done: 'Si hay una cuenta activa con ese correo, recibirás un enlace válido durante 20 minutos.' },
  reset: { title: 'Elegir otra contraseña', action: 'Guardar contraseña', endpoint: '/auth/reset', done: 'Guardamos tu contraseña y cerramos las sesiones anteriores.' },
}

function Field({ name, label, ...props }) {
  return <div className="field"><label htmlFor={name}>{label}</label><input id={name} name={name} required {...props} /></div>
}

function PolicyDialog({ policy, onDismiss, onAccept }) {
  const dialogRef = useRef(null)
  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => { if (dialog?.open) dialog.close() }
  }, [])

  return <dialog ref={dialogRef} className="policy-dialog" aria-labelledby="policy-dialog-title"
    onCancel={onDismiss} onClick={event => { if (event.target === dialogRef.current) onDismiss() }}>
    <header className="policy-dialog-header">
      <div><small>RemateCR AI · Texto de demostración</small><h2 id="policy-dialog-title">{policy.title}</h2><small>Versión {policy.id}</small></div>
      <button type="button" className="policy-dialog-close" aria-label="Cerrar sin aceptar" onClick={onDismiss}>×</button>
    </header>
    <div className="policy-dialog-body" tabIndex={0}>
      {policy.sections.map(section => <section className="policy-section" key={section.title}>
        <h3>{section.title}</h3>{section.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      </section>)}
      {policy.references?.length > 0 && <section className="policy-section policy-references">
        <h3>Referencia oficial</h3>{policy.references.map(reference => <p key={reference.url}><a href={reference.url} target="_blank" rel="noreferrer">{reference.label}</a></p>)}
      </section>}
      <p className="policy-demo-note">Estos textos son extensos para explicar la demostración. Requieren revisión jurídica e institucional antes de utilizar la plataforma con público real.</p>
    </div>
    <footer className="policy-dialog-footer">
      <button type="button" className="button secondary" onClick={onDismiss}>Cerrar sin aceptar</button>
      <button type="button" className="button primary" onClick={onAccept}>Aceptar y continuar</button>
    </footer>
  </dialog>
}

function PolicyConsents({ onAcceptanceChange }) {
  const result = useRemote('/policies')
  const [accepted, setAccepted] = useState({})
  const [activePolicy, setActivePolicy] = useState(null)
  if (result.pending) return <Loading label="Cargando términos y política de privacidad" />
  if (result.error) return <Problem error={result.error} retry={result.retry} />
  const policies = result.data?.policies ?? []
  const entries = [
    { field: 'terms', id: 'terminos-demo-v2' },
    { field: 'privacy', id: 'privacidad-demo-v3' },
  ].map(entry => ({ ...entry, policy: policies.find(policy => policy.id === entry.id) }))
  if (entries.some(entry => !entry.policy?.sections?.length)) {
    return <p className="inline-error" role="alert">No pudimos cargar las versiones vigentes. Volvé a intentar antes de crear la cuenta.</p>
  }
  function changeAcceptance(field, value) {
    const next = { ...accepted, [field]: value }
    setAccepted(next)
    onAcceptanceChange(Boolean(next.terms && next.privacy))
  }
  function accept(field) { changeAcceptance(field, true); setActivePolicy(null) }
  return <fieldset className="policy-consents">
    <legend>Leé y aceptá los textos de la demostración</legend>
    <p>Para habilitar la creación de la cuenta, abrí cada texto y presioná «Aceptar y continuar» al terminar de revisarlo.</p>
    {entries.map(({ field, policy }) => <div className="policy-consent-row" key={field}>
      <div><strong>{policy.title}</strong><small>{accepted[field] ? `Aceptado · versión ${policy.id}` : 'Pendiente de lectura y aceptación'}</small></div>
      <button type="button" className="button secondary" onClick={() => setActivePolicy(policy)}>{accepted[field] ? 'Volver a leer' : 'Leer texto'}</button>
      {accepted[field] && <>
        <button type="button" className="policy-clear-button" onClick={() => changeAcceptance(field, false)}>Quitar aceptación</button>
        <input type="hidden" name={field} value={policy.id} />
      </>}
    </div>)}
    {activePolicy && <PolicyDialog policy={activePolicy} onDismiss={() => setActivePolicy(null)} onAccept={() => accept(activePolicy.id === 'terminos-demo-v2' ? 'terms' : 'privacy')} />}
  </fieldset>
}

export function AccountAccess({ mode }) {
  const flow = flows[mode]
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [done, setDone] = useState(false)
  const [lookupState, setLookupState] = useState('idle')
  const [lookupName, setLookupName] = useState('')
  const [manualName, setManualName] = useState(false)
  const [policiesAccepted, setPoliciesAccepted] = useState(false)
  const [token] = useState(() => window.location.hash.slice(1))
  async function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const body = Object.fromEntries(fields)
    if (mode === 'register') Object.assign(body, { version: 'cuenta-v4', accepted: fields.has('terms') && fields.has('privacy'), identificationMode: manualName ? 'manual' : 'hacienda' })
    if (mode === 'reset') body.token = token
    if (body.password && new TextEncoder().encode(body.password).length > 72) {
      setProblem('La contraseña supera los 72 bytes. Probá con una más corta.')
      return
    }
    setBusy(true)
    setProblem('')
    try {
      await api(flow.endpoint, { method: 'POST', body })
      setDone(true)
    } catch (error) { setProblem(error.message) }
    finally { setBusy(false) }
  }
  async function lookup(event) {
    const input = event.currentTarget
    const identification = input.value.replace(/\D/g, '')
    setLookupName(''); setManualName(false); setLookupState('loading'); setProblem('')
    try {
      const result = await api('/auth/identification?identification=' + encodeURIComponent(identification))
      setLookupName(result.name); setLookupState('found')
      const form = input.form
      if (form) { const nameField = form.elements.namedItem('name'); if (nameField) nameField.value = result.name }
    } catch (error) {
      setManualName(true); setLookupState('manual')
      const message = error.code === 'NOT_FOUND'
        ? 'El backend todavía no tiene activa la consulta de Hacienda. Reiniciá el backend y volvé a intentar.'
        : error.message + ' Podés ingresar tu nombre manualmente.'
      setProblem(message)
    }
  }
  return <><BackLink /><PageHeading title={flow.title} />
    {done ? <section className="card form-card stack"><p role="status">{flow.done}</p><Link to="/login">Iniciar sesión</Link></section> :
    <form className="card form-card stack" onSubmit={submit}>
      {mode === 'register' && <>
        <Field name="identification" label="Identificación (cédula, DIMEX u otra)" inputMode="numeric" pattern="[0-9]{9,12}" minLength={9} maxLength={12} onBlur={lookup} autoComplete="off" />
        {lookupState === 'loading' && <p role="status">Consultando Hacienda…</p>}
        {lookupState === 'found' && <p role="status">Nombre encontrado: {lookupName}</p>}
        {manualName && <Field name="name" label="Nombre completo" maxLength={120} autoComplete="name" />}
        {!manualName && <input type="hidden" name="name" value={lookupName} />}
      </>}
      {mode !== 'reset' && <Field name="email" label="Correo electrónico" type="email" maxLength={254} autoComplete="email" />}
      {mode !== 'recover' && <Field name="password" label="Nueva contraseña (mínimo 12 caracteres)" type="password" minLength={12} maxLength={72} autoComplete="new-password" />}
      {mode === 'register' && <PolicyConsents onAcceptanceChange={setPoliciesAccepted} />}
      {problem && <p role="alert" className="inline-error">{problem}</p>}
      {mode === 'register' && !policiesAccepted && <p className="policy-consent-hint">La cuenta se habilita cuando aceptás ambas versiones.</p>}
      <div><button className="button primary" disabled={busy || (mode === 'register' && !policiesAccepted)}>{flow.action}</button></div>
      {mode === 'reset' && <Link to="/recuperar">Solicitar otro enlace</Link>}
    </form>}</>
}

function PendingClosures() {
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const result = useRemote('/auth/closures?limit=20&page=' + page)
  async function approve() {
    setBusy(true)
    setProblem('')
    try {
      await api('/auth/closures/' + selected + '/approve', { method: 'POST' })
      setSelected(null)
      result.retry()
    } catch (error) { setProblem(error.message) }
    finally { setBusy(false) }
  }
  return <section className="card form-card stack">
    <h2>Solicitudes de baja pendientes</h2>
    {result.pending && <Loading label="Cargando solicitudes" />}
    {result.error && <Problem error={result.error} retry={result.retry} />}
    {result.data && (result.data.items.length ? <ul>{result.data.items.map(item =>
      <li key={item.id}>{new Date(item.requestedAt).toLocaleDateString('es-CR')} · Folio {item.id}
        <button className="button secondary" disabled={busy} onClick={() => setSelected(item.id)}>Revisar baja</button></li>
    )}</ul> : <p>No hay solicitudes pendientes.</p>)}
    {selected && <div><p>Al aprobar el folio {selected} se eliminarán la cuenta y sus solicitudes de seguimiento, incluidos los comentarios y el historial. Solo se conservarán conteos anónimos del CRM.</p>
      <button className="button primary" disabled={busy} onClick={approve}>Aprobar baja definitiva</button>
      <button className="button secondary" disabled={busy} onClick={() => setSelected(null)}>Cancelar</button></div>}
    {problem && <p role="alert">{problem}</p>}
    {page > 1 && <button className="button secondary" onClick={() => setPage(page - 1)}>Anterior</button>}
    {result.data?.nextPage && <button className="button secondary" onClick={() => setPage(result.data.nextPage)}>Siguiente</button>}
  </section>
}

export function Profile() {
  const accepted = useRemote('/auth/acceptances')
  const { user, setAccount } = useSession()
  const [problem, setProblem] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setProblem('')
    setMessage('')
    setBusy(true)
    try {
      if (fields.has('password')) {
        const { receipt } = await api('/auth/closure', { method: 'POST', body: { password: fields.get('password'), confirmed: fields.has('confirmed') } })
        window.location.replace('/baja-recibida#' + receipt.id)
      } else {
        const data = await api('/auth/me', { method: 'PATCH', body: { name: fields.get('name') } })
        setAccount(data.user)
        setMessage('Nombre actualizado.')
      }
    } catch (error) { setProblem(error.message) }
    finally { setBusy(false) }
  }
  return <><PageHeading title="Mi cuenta">{user.email}</PageHeading>
    {problem && <p className="inline-error" role="alert">{problem}</p>}
    <div className="split auth-grid">
      <form className="card form-card stack" onSubmit={submit}>
        <Field name="name" label="Nombre" defaultValue={user.name} maxLength={120} autoComplete="name" />
        <button className="button secondary" disabled={busy}>Guardar nombre</button>
        {message && <p role="status">{message}</p>}
      </form>
      <form className="card form-card stack" onSubmit={submit}>
        <h2>Solicitar baja de cuenta</h2><p>Al confirmar se cerrarán tus sesiones. Tras la aprobación se eliminarán tu cuenta y tus solicitudes de seguimiento. Del CRM quedarán únicamente estadísticas anónimas. Guardá el folio para consultar el resultado.</p>
        <Field name="password" label="Contraseña actual" type="password" autoComplete="current-password" />
        <label><input name="confirmed" type="checkbox" required /> Confirmo que quiero solicitar la baja.</label>
        <button className="button secondary" disabled={busy}>Confirmar solicitud de baja</button>
      </form>
    </div>{user.role === 'buyer' && <BuyerPreferences />}{user.role === 'admin' && <PendingClosures />}
    <section className="card form-card"><h2>Aceptaciones de políticas</h2>
      {accepted.error ? <Problem error={accepted.error} retry={accepted.retry} /> : accepted.pending ? <Loading label="Cargando aceptaciones" /> :
        accepted.data.items.length ? <ul>{accepted.data.items.map(row => <li key={row.id}>{row.id} · {new Date(row.acceptedAt).toLocaleDateString('es-CR')}</li>)}</ul> :
        <p>Esta cuenta no tiene aceptaciones individuales registradas para estas versiones.</p>}
      <Link to="/politicas">Consultar los textos vigentes de la demostración</Link></section></>
}

export function PoliciesPage() {
  const result = useRemote('/policies')
  return <><BackLink /><PageHeading title="Condiciones de la demostración" />
    {result.pending ? <Loading label="Cargando políticas" /> : result.error ? <Problem error={result.error} retry={result.retry} /> :
      result.data.policies.map(policy => <section id={policy.id} key={policy.id} className="card form-card policy-page-section">
        <h2>{policy.title}</h2><small>Versión {policy.id}</small>
        {policy.sections.map(section => <section className="policy-section" key={section.title}>
          <h3>{section.title}</h3>{section.paragraphs.map((text, index) => <p key={index}>{text}</p>)}
        </section>)}
        {policy.references?.map(reference => <p key={reference.url}><a href={reference.url} target="_blank" rel="noreferrer">{reference.label}</a></p>)}
      </section>)}
  </>
}
