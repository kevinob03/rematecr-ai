import { ArrowRight, Building2, CarFront, FileText, Plus, Scale, ShieldCheck, Tag, Check, SearchX, Headset, MapPin, Mail, Phone, MessageCircle, Images, ClipboardCheck, Trash2, Navigation, ExternalLink, Pause, Play } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useRemote } from '../api/useRemote.js'
import { api } from '../api/client.js'
import { useComparison } from '../app/comparison.jsx'
import { CATEGORY, money, moneyExact } from '../app/format.js'
import { useSession } from '../app/session.jsx'
import { useAccessibility } from '../app/accessibility.jsx'
import { NaturalSearch } from './natural-search.jsx'
import { useEffect, useState } from 'react'
import { FavoriteButton, PriceRange, PriceHistory } from './catalog-controls.jsx'
import { DollarReference } from '../components/exchange.jsx'
import { ScorePanel } from './score.jsx'
import { TechnicalPanel } from './technical.jsx'
import { BackLink, Empty, Loading, PageHeading, Pagination, Problem, SourceStatus } from '../components/ui.jsx'
import { ActionDialog } from '../components/action-dialog.jsx'

const categories = [['', 'Todos', null], ['vehicle', 'Vehículos', CarFront], ['property', 'Inmuebles', Building2]]

function AssetIcon({ category, large = false }) {
  const Icon = category === 'property' ? Building2 : CarFront
  return <span className={large ? 'asset-icon large' : 'asset-icon'} aria-hidden="true"><Icon size={large ? 68 : 33} strokeWidth={1.5} /></span>
}

function AddToCompare({ asset, large = false }) {
  const { ids, toggle } = useComparison()
  const selected = ids.includes(asset.id)
  if (large) return <button type="button" className={selected ? 'button secondary' : 'button primary'} aria-pressed={selected} onClick={() => toggle(asset.id)}>
    {selected ? <Check size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
    {selected ? 'En comparación' : 'Agregar a comparación'}
  </button>
  const title = selected ? 'Quitar de la comparación' : 'Agregar a comparación'
  return <button type="button" className="round-action compare-toggle" aria-label={title + ': ' + asset.title} title={title} aria-pressed={selected} onClick={() => toggle(asset.id)}>
    {selected ? <Check size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
  </button>
}

function DeleteAssetButton({ asset, onDeleted }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)

  async function remove(event) {
    event.preventDefault()
    event.stopPropagation()
    setDialogOpen(true)
  }

  async function confirmRemove() {
    setDialogOpen(false)
    setPending(true)
    setError('')
    try {
      await api('/assets/' + encodeURIComponent(asset.id), { method: 'DELETE' })
      onDeleted?.()
    } catch {
      setError('No se pudo eliminar')
    } finally {
      setPending(false)
    }
  }

  return <span className="asset-delete-wrap">
    <button type="button" className="round-action asset-delete-button" aria-label={'Eliminar ' + asset.title} title="Eliminar del catálogo" onClick={remove} disabled={pending}>
      <Trash2 size={17} aria-hidden="true" />
    </button>
    {error ? <span className="asset-delete-error" role="alert">{error}</span> : null}
    {dialogOpen ? <ActionDialog title="Eliminar bien del catálogo" message={`¿Querés eliminar «${asset.title}»? Esta acción no se puede deshacer.`} confirmLabel="Eliminar" danger onCancel={() => setDialogOpen(false)} onConfirm={confirmRemove} /> : null}
  </span>
}

function AssetRow({ asset, canDelete = false, onDeleted }) {
  return <article className="asset-row">
    <Link className="asset-row-link" to={'/bienes/' + encodeURIComponent(asset.id)}>
      {asset.coverImage ? <img className="asset-row-image" src={asset.coverImage} alt={asset.images?.[0]?.alt || ''} loading="lazy" width="112" height="84" /> : <AssetIcon category={asset.category} />}
      <div className="asset-main"><span className="eyebrow">{CATEGORY[asset.category] || 'Bien'}</span><h3>{asset.title}</h3></div>
      <div className="asset-price"><span>Precio publicado</span><strong>{money(asset.price)}</strong></div>
      <ArrowRight size={18} className="asset-arrow" aria-hidden="true" />
    </Link>
    <AddToCompare asset={asset} />
    {canDelete ? <DeleteAssetButton asset={asset} onDeleted={onDeleted} /> : null}
  </article>
}

function EstimatePanel({ items }) {
  const estimates = items.filter(item => typeof item.estimatedTotal === 'number').slice(0, 2)
  if (!estimates.length) return null
  return <section className="card total-card">
    <div className="panel-heading"><span className="panel-icon"><Scale size={19} aria-hidden="true" /></span><h2>Costo total estimado</h2></div>
    <dl className="totals-list">
      {estimates.map(item => <div key={item.id}><dt>{item.title}</dt><dd>{money(item.estimatedTotal)}</dd></div>)}
    </dl>
    <Link to="/comparar" className="soft-link">Abrir comparador <ArrowRight size={16} aria-hidden="true" /></Link>
  </section>
}

function CatalogSource() {
  return <section className="card source-card">
    <div className="panel-heading"><span className="panel-icon"><ShieldCheck size={20} aria-hidden="true" /></span><h2>Procedencia</h2></div>
    <p>Este catálogo permite explorar propiedades y vehículos de muestra. Las publicaciones nuevas pasan por revisión antes de aparecer aquí.</p>
  </section>
}

function LocationPanel({ location }) {
  if (!location) return null
  const label = typeof location === 'string'
    ? location
    : location.label || [location.address, location.district, location.canton, location.province].filter(Boolean).join(', ')
  if (!label) return null
  const query = `${label}, Costa Rica`
  const encodedQuery = encodeURIComponent(query)
  return <section className="detail-section location-panel">
    <div className="panel-heading"><span className="panel-icon"><MapPin size={19} aria-hidden="true" /></span><h2>Ubicación</h2></div>
    <p className="location-label">{label}</p>
    <div className="location-map-wrap"><iframe title={`Mapa de ${label}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://www.google.com/maps?q=${encodedQuery}&output=embed`} /></div>
    <div className="location-actions">
      <a className="button primary" href={`https://www.waze.com/ul?q=${encodedQuery}&navigate=yes`} target="_blank" rel="noreferrer"><Navigation size={16} aria-hidden="true" /> Ir a Waze</a>
      <a className="button secondary" href={`https://www.google.com/maps/search/?api=1&query=${encodedQuery}`} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" /> Abrir mapa</a>
    </div>
    <small>La ubicación proviene de la fuente publicada y puede ser aproximada. Confirmá el punto exacto antes de visitar el inmueble.</small>
  </section>
}

export function CatalogPage() {
  const { user } = useSession()
  const { preferences } = useAccessibility()
  const [params, setParams] = useSearchParams()
  const requestedCategory = params.get('categoria')
  const category = requestedCategory === 'vehicle' || requestedCategory === 'property' ? requestedCategory : ''
  const search = (params.get('q') || '').slice(0, 100)
  const requestedPage = Number(params.get('pagina'))
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 10_000 ? requestedPage : 1
  const query = new URLSearchParams()
  if (category) query.set('category', category)
  if (search) query.set('search', search)
  for (const key of ['minPrice', 'maxPrice']) {
    if (params.has(key)) query.set(key, params.get(key))
  }
  if (page > 1) query.set('page', String(page))
  const catalog = useRemote('/assets' + (query.size ? '?' + query.toString() : ''))
  const items = catalog.data?.items || []
  const heroImages = items.filter(item => item.coverImage)
  const [activeHeroImage, setActiveHeroImage] = useState(0)
  const [heroPaused, setHeroPaused] = useState(false)

  useEffect(() => {
    setActiveHeroImage(0)
  }, [category, search, page])

  useEffect(() => {
    if (heroImages.length < 2 || preferences.reducedMotion || heroPaused) return undefined
    const timer = window.setInterval(() => setActiveHeroImage(index => (index + 1) % heroImages.length), 5200)
    return () => window.clearInterval(timer)
  }, [heroImages.length, preferences.reducedMotion, heroPaused])

  function controlHeroImages() {
    if (preferences.reducedMotion) {
      setActiveHeroImage(index => (index + 1) % heroImages.length)
      return
    }
    setHeroPaused(paused => !paused)
  }

  function selectCategory(next) {
    const filters = new URLSearchParams(params)
    if (next) filters.set('categoria', next)
    else filters.delete('categoria')
    filters.delete('pagina')
    setParams(filters)
  }

  return <>
    <section className="catalog-hero">
      <div className="hero-content">
        <SourceStatus />
        <h1>Catálogo de bienes</h1>
        <p>Explorá vehículos e inmuebles y compará su costo estimado antes de tomar una decisión.</p>
        <Link className="button secondary catalog-submit-link" to="/publicar"><Plus size={16} aria-hidden="true" /> Publicar un bien</Link>
      </div>
      <div className="hero-visual">
        <img
          key={heroImages[activeHeroImage]?.coverImage || 'hero-fallback'}
          className={heroImages.length ? 'hero-image is-catalog-image' : 'hero-image'}
          src={heroImages[activeHeroImage]?.coverImage || '/images/auction-garage.webp'}
          alt=""
          width="900"
          height="400"
        />
        <small>{heroImages[activeHeroImage]?.title || 'Imagen ilustrativa'}</small>
        {heroImages.length > 1 ? <button
          type="button"
          className="hero-rotation-toggle"
          aria-label={preferences.reducedMotion ? 'Mostrar la siguiente imagen del catálogo' : heroPaused ? 'Reanudar cambio automático de imágenes' : 'Pausar cambio automático de imágenes'}
          aria-pressed={preferences.reducedMotion ? undefined : heroPaused}
          onClick={controlHeroImages}
        >
          {preferences.reducedMotion ? <ArrowRight size={17} aria-hidden="true" /> : heroPaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
        </button> : null}
      </div>
    </section>
    {user?.role === 'buyer' && <NaturalSearch key={params.toString()} apply={setParams} />}
    <PriceRange key={'price-' + params.toString()} params={params} setParams={setParams} />
    <div className="filters" role="group" aria-label="Filtros del catálogo">
      {categories.map(([id, label, Icon]) => <button className="filter" key={id} type="button" aria-pressed={category === id} onClick={() => selectCategory(id)}>
        {Icon ? <Icon size={17} aria-hidden="true" /> : null}{label}
      </button>)}
      {['minPrice', 'maxPrice'].filter(key => params.has(key)).map(key => <button className="filter" key={key} onClick={() => {
        const next = new URLSearchParams(params)
        next.delete(key)
        next.delete('pagina')
        setParams(next)
      }}>{key === 'minPrice' ? 'Desde' : 'Hasta'} {money(Number(params.get(key)))} · Quitar</button>)}
      {search ? <button className="filter clear-search" type="button" onClick={() => setParams(old => {
        const next = new URLSearchParams(old)
        next.delete('q')
        next.delete('pagina')
        return next
      })}>Quitar búsqueda</button> : null}
    </div>
    {catalog.pending ? <Loading label="Cargando catálogo" /> : catalog.error ? <Problem error={catalog.error} retry={catalog.retry} /> :
      <div className="catalog-content">
        <aside className="catalog-summary" aria-label="Resumen del catálogo"><EstimatePanel items={items} /><CatalogSource /></aside>
        {items.length ? <section className="card catalog-results">
          <div className="section-heading"><div><h2>{search ? 'Resultados de búsqueda' : 'Bienes disponibles'}</h2>{search ? <p>Resultados para «{search}»</p> : null}</div><span>{items.length} {items.length === 1 ? 'bien' : 'bienes'}</span></div>
          <div className="asset-list">{items.map(item => <AssetRow asset={item} canDelete={user?.role === 'admin'} onDeleted={catalog.retry} key={item.id} />)}</div>
        </section> : <Empty icon={SearchX} title={category === 'property' && !search ? 'Sin inmuebles en el catálogo' : 'No encontramos bienes'} action={<button className="button secondary" onClick={() => setParams({})}>Ver todos los bienes</button>}>
          {category === 'property' && !search ? 'Podés explorar los vehículos disponibles para la demostración.' : 'Cambiá los filtros o probá con otra búsqueda.'}
        </Empty>}
      </div>}
    {catalog.data ? <Pagination page={page} nextPage={catalog.data.nextPage} onChange={number => setParams(old => {
      const next = new URLSearchParams(old)
      next.set('pagina', String(number))
      return next
    })} /> : null}
  </>
}

export function FavoritesPage() {
  const [page, setPage] = useState(1)
  const remote = useRemote('/favorites?page=' + page)
  return <><PageHeading title="Mis favoritos">Bienes que guardaste para revisar después.</PageHeading>
    {remote.pending ? <Loading label="Cargando favoritos" /> : remote.error ? <Problem error={remote.error} retry={remote.retry} /> :
      <>{remote.data.items.length ? <section className="card catalog-results">{remote.data.items.map(item =>
        <AssetRow key={item.id} asset={item} />)}</section> : <Empty title="No hay favoritos en esta página"
          action={<Link className="button secondary" to="/">Explorar catálogo</Link>}>Podés guardar un bien desde su ficha.</Empty>}
        <Pagination page={page} nextPage={remote.data.nextPage} onChange={setPage} /></>}
  </>
}

export function AssetPage() {
  const { assetId } = useParams()
  const { user } = useSession()
  const { ids } = useComparison()
  const remote = useRemote('/assets/' + encodeURIComponent(assetId))
  if (remote.pending) return <Loading label="Cargando ficha" />
  if (remote.error?.status === 404) return <Empty title="No encontramos ese bien" action={<Link className="button secondary" to="/">Volver al catálogo</Link>} />
  if (remote.error) return <Problem error={remote.error} retry={remote.retry} />

  const asset = remote.data.asset
  const sourceState = { demo: 'Demostración', verified: 'Fuente verificada', unverified: 'Fuente por verificar' }[asset.sourceStatus]
  const followUp = '/seguimiento/nuevo/' + encodeURIComponent(asset.id)
  const details = asset.details || {}
  const location = details.location
  const demo = asset.sourceStatus === 'demo' || details.fictitious === true
  return <>
    <BackLink />
    <PageHeading title={asset.title} action={<SourceStatus status={asset.sourceStatus} />}>{CATEGORY[asset.category] || 'Bien'} del catálogo</PageHeading>
    <div className="split detail-split">
      <div className="stack">
        <section className="card detail-card">
          <PhotoGallery images={asset.images || []} title={asset.title} category={asset.category} />
          {user?.role === 'buyer' && <FavoriteButton key={asset.id} assetId={asset.id} />}
          {demo && <p className="demo-disclosure"><ShieldCheck size={16} aria-hidden="true" /> Catálogo de demostración: algunos datos e imágenes son de muestra.</p>}
          <section className="detail-section"><div className="section-heading"><h2>Descripción</h2></div>{asset.summary ? <p className="detail-description">{asset.summary}</p> : null}</section>
          <AssetSpecifications asset={asset} details={details} />
          <LocationPanel location={location} />
          <div className="detail-tags"><span><Tag size={16} aria-hidden="true" /> {CATEGORY[asset.category] || 'Bien'}</span><span><FileText size={16} aria-hidden="true" /> {sourceState || 'Estado sin confirmar'}</span></div>
          <div className="action-group"><AddToCompare asset={asset} large />{ids.length ? <Link className="button secondary" to="/comparar">Abrir comparador <ArrowRight size={17} aria-hidden="true" /></Link> : null}</div>
        </section>
        <section className="card source-card">
          <div className="panel-heading"><span className="panel-icon"><ShieldCheck size={20} aria-hidden="true" /></span><h2>Procedencia del bien</h2></div>
          <p>{asset.source || 'Fuente pendiente de confirmar'}</p>
          {asset.sourceUrl && <a href={asset.sourceUrl} target="_blank" rel="noreferrer">Abrir fuente original</a>}
        </section>
      </div>
      <aside className="stack" aria-label="Costos y seguimiento">
        <section className="card detail-price-card">
          {details.discountPercent !== undefined ? <span className="discount-badge">{details.discountPercent}% descuento{demo?' · demostración':''}</span> : null}
          <span className="eyebrow">{details.informativeValue!==undefined?'Valor informativo':'Precio publicado'}</span>
          <strong className="detail-main-price">{details.informativeValue!==undefined?moneyExact(Number(details.informativeValue)):money(asset.price)}</strong>
          {details.appraisedValue!==undefined&&details.appraisedValue!==null ? <div className="detail-appraisal"><span>Valor de avalúo</span><strong>{moneyExact(Number(details.appraisedValue))}</strong></div> : null}
          {details.folioReference ? <div className="detail-folio"><FileText size={15} aria-hidden="true" /> Código de publicación: {details.folioReference}</div> : null}
        </section>
        {asset.contactName ? <ContactPanel asset={asset} demo={demo} /> : null}
        {user?.role === 'buyer' && <ScorePanel key={asset.id} assetId={asset.id} />}
        {user?.role === 'buyer' && <TechnicalPanel key={'technical-' + asset.id} assetId={asset.id} />}
        <PriceHistory key={asset.id} assetId={asset.id} />
        <section className="card total-card">
          <div className="panel-heading"><span className="panel-icon"><Scale size={19} aria-hidden="true" /></span><h2>Desglose de costos</h2></div>
          <dl className="totals-list">
            <div><dt>Precio publicado</dt><dd>{money(asset.price)}</dd></div>
            {(asset.costs || []).map(cost => <div key={cost.id}><dt>{cost.label}</dt><dd>{money(cost.amount)}</dd></div>)}
            <div className="total-line"><dt>Costo total estimado</dt><dd>{money(asset.estimatedTotal)}</dd></div>
          </dl>
          <DollarReference amount={asset.estimatedTotal} />
        </section>
        {!user || user.role === 'buyer' ? <section className="card source-card">
          <div className="panel-heading"><span className="panel-icon"><Headset size={20} aria-hidden="true" /></span><h2>Seguimiento del bien</h2></div>
          <p>Compartí una consulta con el equipo si necesitás ayuda para evaluarlo.</p>
          <Link className="button secondary" to={followUp}>Solicitar seguimiento <ArrowRight size={16} aria-hidden="true" /></Link>
        </section> : null}
      </aside>
    </div>
  </>
}

const propertyTypeLabel = {house:'Casa',apartment:'Apartamento',land:'Lote',commercial:'Comercial',farm:'Finca',other:'Otro'}
const conditionLabel = {new:'Nuevo',excellent:'Excelente',good:'Bueno',fair:'Regular',needs_repairs:'Requiere reparaciones',project:'Proyecto'}
const fuelLabel = {gasoline:'Gasolina',diesel:'Diésel',hybrid:'Híbrido',electric:'Eléctrico',lpg:'Gas LP',other:'Otro'}
const transmissionLabel = {manual:'Manual',automatic:'Automática',cvt:'CVT',other:'Otra'}
const bodyTypeLabel = {sedan:'Sedán',hatchback:'Hatchback',suv:'SUV',pickup:'Pick-up',van:'Van',truck:'Camión',motorcycle:'Motocicleta',other:'Otro'}
const reportStatusLabel = {reported_good:'Reportado: bueno',reported_fair:'Reportado: regular',reported_poor:'Reportado: con problemas',not_reported:'No informado',documented:'Registros reportados',partial:'Registros parciales',none_reported:'No se reportaron registros',seller_reports_none:'El vendedor indica que no hubo accidentes',seller_reports_accident:'El vendedor reporta accidentes',seller_reports_current:'El vendedor indica que está vigente',seller_reports_expired:'El vendedor indica que está vencida'}

function PhotoGallery({ images, title, category }) {
  const [active, setActive] = useState(0)
  if (!images.length) return <div className="detail-art"><AssetIcon category={category} large /><span>Ficha de demostración sin fotografías</span></div>
  const selected = images[Math.min(active, images.length - 1)]
  return <div className="photo-gallery">
    <figure className="photo-main"><img src={selected.url} alt={selected.alt || title} width="1200" height="800" /><figcaption>{selected.alt || title}</figcaption></figure>
    {images.length > 1 ? <div className="photo-thumbnails" role="group" aria-label="Fotografías de la publicación">
      {images.map((image,index) => <button type="button" key={image.url} className={index===active?'photo-thumb is-active':'photo-thumb'} onClick={()=>setActive(index)} aria-pressed={index===active} aria-label={`Mostrar fotografía ${index+1}`}>
        <img src={image.url} alt="" loading="lazy" width="160" height="110" />
      </button>)}
    </div> : null}
    <span className="photo-count"><Images size={15} aria-hidden="true" /> {images.length} {images.length===1?'fotografía':'fotografías'}</span>
  </div>
}

function AssetSpecifications({ asset, details }) {
  const property = asset.category === 'property'
  const values = property ? [
    ['Tipo de inmueble',propertyTypeLabel[details.propertyType]],
    ['Habitaciones',details.bedrooms],['Baños',details.bathrooms],['Estacionamientos',details.parking],
    ['Área del terreno',details.landAreaM2 ? `${details.landAreaM2} m²` : null],
    ['Área de construcción',details.constructionAreaM2 ? `${details.constructionAreaM2} m²` : null],
    ['Estado',conditionLabel[details.condition]],
  ] : [
    ['Marca',details.make],['Modelo',details.model],['Año',details.year],
    ['Kilometraje',details.mileageKm !== undefined ? `${Number(details.mileageKm).toLocaleString('es-CR')} km` : null],
    ['Combustible',fuelLabel[details.fuel]],['Transmisión',transmissionLabel[details.transmission]],
    ['Tipo de carrocería',bodyTypeLabel[details.bodyType]],['Color',details.color],['Estado',conditionLabel[details.condition]],
    ['Cilindrada',details.engineCc ? `${details.engineCc} cc` : null],
  ]
  const features = details.features || []
  const report = details.conditionReport
  return <section className="detail-section">
    <div className="panel-heading"><span className="panel-icon"><ClipboardCheck size={19} aria-hidden="true" /></span><h2>Características principales</h2></div>
    <dl className="spec-grid">{values.filter(([,value])=>value!==undefined&&value!==null&&value!=='').map(([label,value])=><div className="spec-item" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {features.length ? <><h3 className="feature-title">Detalles y equipamiento</h3><ul className="feature-list">{features.map(feature=><li key={feature}>{feature}</li>)}</ul></> : null}
    {!property&&report?<div className="condition-report"><h3>Condición reportada</h3><p>Información de muestra declarada para el anuncio; no equivale a una inspección mecánica.</p><dl>{[['Motor',report.engine],['Transmisión',report.transmission],['Frenos',report.brakes],['Llantas',report.tires],['Mantenimiento',report.maintenance],['Accidentes',report.accidentHistory],['Inspección técnica',report.inspection],['Defectos',report.knownIssues]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{reportStatusLabel[value]||value}</dd></div>)}</dl><p>{report.notes}</p></div>:null}
  </section>
}

function ContactPanel({ asset, demo }) {
  const phone = asset.contactPhone || ''
  const digits = phone.replace(/\D/g,'')
  const safePhone = !demo && digits.length >= 8 && !digits.endsWith('0000')
  const normalized = digits.length === 8 ? `506${digits}` : digits
  const phoneHref = safePhone ? `tel:+${normalized}` : undefined
  const whatsappHref = safePhone ? `https://wa.me/${normalized}` : undefined
  const emailHref = !demo && asset.contactEmail?.endsWith('.invalid') === false ? `mailto:${asset.contactEmail}` : undefined
  return <section className="card contact-card">
    <div className="panel-heading"><span className="panel-icon"><Headset size={19} aria-hidden="true" /></span><h2>Contacto</h2></div>
    <strong>{asset.contactName}</strong>
    {asset.contactPhone ? <p><Phone size={15} aria-hidden="true" /> {asset.contactPhone} <span className="contact-preference">· {asset.contactMethod==='whatsapp'?'WhatsApp':'Llamada'}</span></p> : null}
    {asset.contactEmail ? <p><Mail size={15} aria-hidden="true" /> {asset.contactEmail}</p> : null}
    {safePhone ? <a className="button secondary contact-action" href={asset.contactMethod==='whatsapp'?whatsappHref:phoneHref} target={asset.contactMethod==='whatsapp'?'_blank':undefined} rel={asset.contactMethod==='whatsapp'?'noreferrer':undefined}>
      {asset.contactMethod==='whatsapp'?<MessageCircle size={16} aria-hidden="true"/>:<Phone size={16} aria-hidden="true"/>}{asset.contactMethod==='whatsapp'?'Contactar por WhatsApp':'Llamar al vendedor'}
    </a> : <small className="demo-contact-note">Contacto de muestra; los canales no están habilitados.</small>}
    {emailHref ? <a className="contact-email-link" href={emailHref}>Enviar correo</a> : null}
  </section>
}
