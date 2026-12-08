import { useState } from 'react'
import { ImagePlus, X, CarFront, House, CheckCircle2, AlertCircle, Upload, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import { BackLink, PageHeading } from '../components/ui.jsx'

const enumOptions = {
  propertyType:[['house','Casa'],['apartment','Apartamento'],['land','Lote'],['commercial','Local comercial'],['farm','Finca'],['other','Otro']],
  propertyCondition:[['new','Nueva'],['excellent','Excelente'],['good','Buena'],['needs_repairs','Requiere reparaciones'],['project','Proyecto']],
  vehicleCondition:[['new','Nuevo'],['excellent','Excelente'],['good','Bueno'],['fair','Regular'],['needs_repairs','Requiere reparaciones']],
  fuel:[['gasoline','Gasolina'],['diesel','Diésel'],['hybrid','Híbrido'],['electric','Eléctrico'],['lpg','Gas LP'],['other','Otro']],
  transmission:[['manual','Manual'],['automatic','Automática'],['cvt','CVT'],['other','Otra']],
  bodyType:[['sedan','Sedán'],['hatchback','Hatchback'],['suv','SUV'],['pickup','Pick-up'],['van','Van'],['truck','Camión'],['motorcycle','Motocicleta'],['other','Otro']],
  mechanicalStatus:[['reported_good','Reportado en buen estado'],['reported_fair','Reportado en estado regular'],['reported_poor','Reportado con problemas'],['not_reported','No informado']],
  maintenance:[['documented','Con registros'],['partial','Registros parciales'],['none_reported','No se reportaron registros'],['not_reported','No informado']],
  accidentHistory:[['seller_reports_none','Vendedor indica que no hubo accidentes'],['seller_reports_accident','Vendedor reporta accidentes'],['not_reported','No informado']],
  inspection:[['seller_reports_current','Vendedor indica que está vigente'],['seller_reports_expired','Vendedor indica que está vencida'],['not_reported','No informado']],
}

async function photoDataUrl(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Elegí fotos JPG, PNG o WebP.')
  if (file.size > 15_000_000) throw new Error('Cada archivo original debe pesar menos de 15 MB.')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1,1600/bitmap.width,1200/bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1,Math.round(bitmap.width*scale))
  canvas.height = Math.max(1,Math.round(bitmap.height*scale))
  canvas.getContext('2d',{alpha:false}).drawImage(bitmap,0,0,canvas.width,canvas.height)
  bitmap.close()
  let quality = .84
  let blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality))
  while (blob && blob.size > 1_200_000 && quality > .55) {
    quality -= .08
    blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality))
  }
  if (!blob || blob.size > 1_200_000) throw new Error('No se pudo reducir la fotografía lo suficiente. Probá con otra imagen.')
  return await new Promise((resolve,reject)=>{
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('No se pudo leer una fotografía.'))
    reader.onload = () => resolve(String(reader.result))
    reader.readAsDataURL(blob)
  })
}

function Field({ label, name, required = false, type = 'text', min, max, step, placeholder, hint, wide = false }) {
  return <label className={wide?'field listing-field listing-field-wide':'field listing-field'}>
    <span>{label}{required?<span className="required-mark"> *</span>:null}</span>
    <input name={name} type={type} required={required} min={min} max={max} step={step} placeholder={placeholder} />
    {hint?<small>{hint}</small>:null}
  </label>
}

function SelectField({ label, name, options, required = true }) {
  return <label className="field listing-field"><span>{label}{required?<span className="required-mark"> *</span>:null}</span>
    <select name={name} required={required} defaultValue=""><option value="" disabled>Seleccioná una opción</option>{options.map(([value,text])=><option value={value} key={value}>{text}</option>)}</select>
  </label>
}

function DetailsFields({ category }) {
  if (category==='property') return <>
    <div className="listing-form-grid">
      <SelectField label="Tipo de propiedad" name="propertyType" options={enumOptions.propertyType} />
      <SelectField label="Estado de la propiedad" name="condition" options={enumOptions.propertyCondition} />
      <Field label="Habitaciones" name="bedrooms" type="number" min="0" max="30" step="1" required />
      <Field label="Baños" name="bathrooms" type="number" min="0" max="30" step="0.5" required />
      <Field label="Espacios de estacionamiento" name="parking" type="number" min="0" max="30" step="1" required />
      <Field label="Área del terreno (m²)" name="landAreaM2" type="number" min="0.1" step="0.01" required />
      <Field label="Área de construcción (m²)" name="constructionAreaM2" type="number" min="0" step="0.01" required />
      <Field label="Valor de avalúo (₡)" name="appraisedValue" type="number" min="1" step="1" hint="Opcional; si no hay avalúo, dejalo vacío." />
      <Field label="Descuento anunciado (%)" name="discountPercent" type="number" min="0" max="100" step="0.1" hint="Opcional; no se calculará automáticamente." />
      <Field label="Referencia de folio" name="folioReference" hint="Opcional; no ingresés datos personales." />
      <Field label="Provincia" name="province" required />
      <Field label="Cantón" name="canton" required />
      <Field label="Distrito" name="district" required />
      <Field label="Características" name="features" placeholder="Patio, cochera, cocina independiente" hint="Separá cada detalle con una coma. Escribí al menos uno." wide required />
    </div>
  </>
  return <div className="listing-form-grid">
    <Field label="Marca" name="make" required />
    <Field label="Modelo" name="model" required />
    <Field label="Año" name="year" type="number" min="1950" max={new Date().getFullYear()+2} step="1" required />
    <Field label="Kilometraje (km)" name="mileageKm" type="number" min="0" max="3000000" step="1" required />
    <SelectField label="Combustible" name="fuel" options={enumOptions.fuel} />
    <SelectField label="Transmisión" name="transmission" options={enumOptions.transmission} />
    <SelectField label="Tipo de carrocería" name="bodyType" options={enumOptions.bodyType} />
    <SelectField label="Estado del vehículo" name="condition" options={enumOptions.vehicleCondition} />
    <Field label="Color" name="color" required />
    <Field label="Cilindrada (cc)" name="engineCc" type="number" min="1" max="20000" step="1" hint="Opcional para vehículos eléctricos u otros casos." />
    <Field label="Provincia" name="province" required />
    <Field label="Cantón" name="canton" required />
    <Field label="Distrito" name="district" required />
    <SelectField label="Motor" name="engineReport" options={enumOptions.mechanicalStatus} />
    <SelectField label="Transmisión (condición)" name="transmissionReport" options={enumOptions.mechanicalStatus} />
    <SelectField label="Frenos" name="brakes" options={enumOptions.mechanicalStatus} />
    <SelectField label="Llantas" name="tires" options={enumOptions.mechanicalStatus} />
    <SelectField label="Historial de mantenimiento" name="maintenance" options={enumOptions.maintenance} />
    <SelectField label="Historial de accidentes" name="accidentHistory" options={enumOptions.accidentHistory} />
    <SelectField label="Inspección técnica" name="inspection" options={enumOptions.inspection} />
    <Field label="Defectos conocidos o reportados" name="knownIssues" required placeholder="Escribí No informado si no hay datos" />
    <Field label="Notas del estado" name="conditionNotes" required wide placeholder="Describí qué se observó o qué reporta el vendedor. No es un diagnóstico mecánico." />
    <Field label="Características y equipamiento" name="features" placeholder="Aire acondicionado, cámara de reversa" hint="Separá cada detalle con una coma. Escribí al menos uno." wide required />
  </div>
}

export function ListingSubmissionPage() {
  const [category,setCategory] = useState('property')
  const [photos,setPhotos] = useState([])
  const [photoBusy,setPhotoBusy] = useState(false)
  const [photoError,setPhotoError] = useState('')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [receipt,setReceipt] = useState(null)

  async function addPhotos(event) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    setPhotoError('')
    if (photos.length + files.length > 8) { setPhotoError('Podés agregar hasta 8 fotografías.'); return }
    setPhotoBusy(true)
    try {
      const next = await Promise.all(files.map(async file=>({name:file.name,data:await photoDataUrl(file)})))
      setPhotos(current=>[...current,...next])
    } catch (problem) { setPhotoError(problem.message || 'No se pudieron procesar las fotos.') }
    finally { setPhotoBusy(false) }
  }

  async function submit(event) {
    event.preventDefault()
    const formElement = event.currentTarget
    setError('')
    setReceipt(null)
    if (photos.length < 2) { setError('Agregá al menos 2 fotografías para crear la galería.'); return }
    const form = new FormData(formElement)
    const value = name => String(form.get(name) || '').trim()
    const number = name => Number(value(name))
    const optionalNumber = name => value(name) ? number(name) : undefined
    const features = value('features').split(',').map(item=>item.trim()).filter(Boolean)
    const location = {province:value('province'),canton:value('canton'),district:value('district')}
    const details = category==='property' ? {
      location,propertyType:value('propertyType'),bedrooms:number('bedrooms'),bathrooms:number('bathrooms'),parking:number('parking'),
      landAreaM2:number('landAreaM2'),constructionAreaM2:number('constructionAreaM2'),condition:value('condition'),features,
      ...(optionalNumber('appraisedValue')?{appraisedValue:optionalNumber('appraisedValue')}:{}),
      ...(optionalNumber('discountPercent')!==undefined?{discountPercent:optionalNumber('discountPercent')}:{}),
      ...(value('folioReference')?{folioReference:value('folioReference')}:{}),
    } : {
      location,make:value('make'),model:value('model'),year:number('year'),mileageKm:number('mileageKm'),fuel:value('fuel'),
      transmission:value('transmission'),bodyType:value('bodyType'),color:value('color'),condition:value('condition'),features,
      conditionReport:{engine:value('engineReport'),transmission:value('transmissionReport'),brakes:value('brakes'),tires:value('tires'),maintenance:value('maintenance'),accidentHistory:value('accidentHistory'),inspection:value('inspection'),knownIssues:value('knownIssues'),notes:value('conditionNotes')},
      ...(optionalNumber('engineCc')?{engineCc:optionalNumber('engineCc')}:{}),
    }
    const payload = {
      category,title:value('title'),summary:value('summary'),price:number('price'),details,
      contactName:value('contactName'),contactPhone:value('contactPhone'),contactMethod:value('contactMethod'),contactEmail:value('contactEmail'),
      images:photos.map(photo=>photo.data),photoRightsConfirmed:form.get('photoRightsConfirmed')==='on',acceptedTerms:form.get('acceptedTerms')==='on',
    }
    setBusy(true)
    try {
      const result = await api('/listing-submissions',{method:'POST',body:payload})
      setReceipt(result.submission)
      formElement.reset()
      setPhotos([])
    } catch (problem) { setError(problem.message || 'No se pudo enviar la publicación.') }
    finally { setBusy(false) }
  }

  if (receipt) return <>
    <BackLink />
    <section className="card submission-success">
      <CheckCircle2 size={38} aria-hidden="true" />
      <h1>Recibimos tu publicación</h1>
      <p>La ficha quedó pendiente de revisión. Solo aparecerá en el catálogo después de que una persona administradora la apruebe.</p>
      <span className="submission-reference">Referencia: {receipt.id}</span>
      <Link className="button primary" to="/">Volver al catálogo</Link>
    </section>
  </>

  return <>
    <BackLink />
    <PageHeading title="Publicar un bien">Completá la ficha y agregá fotos. La publicación se revisa antes de aparecer en el catálogo.</PageHeading>
    <div className="listing-demo-note"><ShieldCheck size={17} aria-hidden="true" /><p>Estás en el catálogo de demostración. Usá información de muestra; los registros enviados quedan en la base local.</p></div>
    {error?<div className="form-error" role="alert"><AlertCircle size={17} aria-hidden="true" />{error}</div>:null}
    <form className="card listing-form" onSubmit={submit}>
      <fieldset className="listing-category-choice"><legend>Tipo de publicación</legend>
        <label className={category==='property'?'category-option selected':'category-option'}><input type="radio" name="category-choice" value="property" checked={category==='property'} onChange={()=>setCategory('property')} /><House size={21} aria-hidden="true" /><span>Propiedad</span></label>
        <label className={category==='vehicle'?'category-option selected':'category-option'}><input type="radio" name="category-choice" value="vehicle" checked={category==='vehicle'} onChange={()=>setCategory('vehicle')} /><CarFront size={21} aria-hidden="true" /><span>Vehículo</span></label>
      </fieldset>
      <section className="listing-form-section"><h2>Información general</h2><div className="listing-form-grid">
        <Field label="Título de la publicación" name="title" required wide placeholder={category==='property'?'Casa con patio · Heredia':'Marca y modelo · año'} />
        <Field label="Precio publicado (₡)" name="price" type="number" min="1" max="2000000000" step="1" required />
        <label className="field listing-field listing-field-wide"><span>Descripción completa<span className="required-mark"> *</span></span><textarea name="summary" minLength="80" maxLength="4000" rows="6" required placeholder="Describí el bien con información que puedas confirmar. Mínimo 80 caracteres." /><small>Incluí estado, distribución, equipamiento y cualquier detalle importante. No agregués información que no conozcás.</small></label>
      </div></section>
      <section className="listing-form-section"><h2>Detalles de {category==='property'?'la propiedad':'el vehículo'}</h2><DetailsFields key={category} category={category} /></section>
      <section className="listing-form-section"><div className="listing-section-heading"><div><h2>Fotografías</h2><p>Agregá entre 2 y 8 fotos. Se convierten a WebP y se optimizan antes de enviarse.</p></div><span>{photos.length}/8</span></div>
        <label className="photo-upload-control"><Upload size={18} aria-hidden="true" /><span>{photoBusy?'Procesando fotografías…':'Seleccionar fotografías'}</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={photoBusy||photos.length>=8} onChange={addPhotos} /></label>
        {photoError?<p className="photo-error" role="alert">{photoError}</p>:null}
        {photos.length?<div className="listing-photo-previews">{photos.map((photo,index)=><figure className="listing-photo-preview" key={`${photo.name}-${index}`}><img src={photo.data} alt={`Vista previa ${index+1}: ${photo.name}`} /><figcaption>{index===0?'Portada':`Foto ${index+1}`}</figcaption><button type="button" className="remove-photo" onClick={()=>setPhotos(current=>current.filter((_,position)=>position!==index))} aria-label={`Quitar fotografía ${index+1}`}><X size={16}/></button></figure>)}</div>:<div className="photo-upload-empty"><ImagePlus size={24} aria-hidden="true" /><span>La primera fotografía se usará como portada.</span></div>}
        <label className="consent-line"><input type="checkbox" name="photoRightsConfirmed" required /><span>Confirmo que puedo compartir y autorizar la publicación de estas fotografías.</span></label>
      </section>
      <section className="listing-form-section"><h2>Contacto del vendedor</h2><div className="listing-form-grid">
        <Field label="Nombre que se mostrará" name="contactName" required />
        <Field label="Teléfono" name="contactPhone" required placeholder="8888-8888" hint="Número de Costa Rica; elegí si preferís llamada o WhatsApp." />
        <SelectField label="Preferencia de contacto" name="contactMethod" options={ [['call','Llamada telefónica'],['whatsapp','WhatsApp']] } />
        <Field label="Correo electrónico" name="contactEmail" type="email" required />
      </div>
        <label className="consent-line"><input type="checkbox" name="acceptedTerms" required /><span>Autorizo que el nombre, teléfono, método de contacto y correo aparezcan en la ficha pública si se aprueba.</span></label>
      </section>
      <div className="listing-form-actions"><button className="button primary" disabled={busy||photoBusy}>{busy?'Enviando publicación…':'Enviar a revisión'}</button><span>Los campos con * son obligatorios. Se requieren al menos 2 fotos.</span></div>
    </form>
  </>
}
