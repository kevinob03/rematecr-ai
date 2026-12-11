import {useState} from 'react'
import {api,uploadPdf} from '../api/client.js'
import {useRemote} from '../api/useRemote.js'
import {Loading,PageHeading,Pagination,Problem} from '../components/ui.jsx'
import {ActionDialog} from '../components/action-dialog.jsx'
import {ExternalCatalogPanel} from '../components/external-catalog-panel.jsx'

const BN_PAGE_SIZE=10

export function ImportReview(){
  const [page,setPage]=useState(1)
  const [historyPage,setHistoryPage]=useState(1)
  const [openBatch,setOpenBatch]=useState(null)
  const [reasonByRow,setReasonByRow]=useState({})
  const [selectedImports,setSelectedImports]=useState(()=>new Set())
  const [categoryTab,setCategoryTab]=useState('all')
  const [importSearch,setImportSearch]=useState('')
  const [csv,setCsv]=useState('title,category,summary,price,sourceUrl\n')
  const [sourceName,setSourceName]=useState('')
  const [eventId,setEventId]=useState(()=>crypto.randomUUID())
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const [sicopBusy,setSicopBusy]=useState(false)
  const [sicopPreview,setSicopPreview]=useState(null)
  const [bnBusy,setBnBusy]=useState(false)
  const [bnImporting,setBnImporting]=useState(false)
  const [bnPreview,setBnPreview]=useState(null)
  const [bnSelected,setBnSelected]=useState(()=>new Set())
  const [bnCategoryTab,setBnCategoryTab]=useState('all')
  const [bnSearch,setBnSearch]=useState('')
  const [bnPage,setBnPage]=useState(1)
  const [sourceTab,setSourceTab]=useState('sicop')
  const [dialog,setDialog]=useState(null)
  const pendingQuery=new URLSearchParams({page:String(page)})
  if(categoryTab!=='all')pendingQuery.set('category',categoryTab)
  if(importSearch.trim())pendingQuery.set('search',importSearch.trim())
  const pending=useRemote('/imports/pending?'+pendingQuery.toString())
  const pendingSummary=useRemote('/imports/pending/summary')
  const history=useRemote('/imports/history?page='+historyPage)
  const batchDetails=useRemote(openBatch?'/imports/batches/'+openBatch:null)
  async function loadCsv(event){
    const file=event.target.files?.[0]
    if(!file)return
    if(file.size>500_000){setError('El CSV supera el límite de 500.000 bytes.');event.target.value='';return}
    try{setCsv(await file.text());setError('')}
    catch{setError('No pudimos leer el archivo CSV.')}
  }
  async function submit(event){
    event.preventDefault();setBusy(true);setMessage('');setError('')
    try{
      const result=await api('/imports/csv',{method:'POST',body:{eventId,sourceName,csv}})
      setMessage(`Importación recibida: ${result.rows.length} filas en revisión. ${result.replay?'Se reconoció como reintento.':''}`)
      setEventId(crypto.randomUUID());setPage(1);setHistoryPage(1);pending.retry();pendingSummary.retry();history.retry()
    }catch(problem){setError(problem.message)}
    finally{setBusy(false)}
  }
  async function scanSicop(){
    setSicopBusy(true);setError('');setMessage('');setSicopPreview(null)
    try{setSicopPreview(await api('/imports/sicop/preview'))}
    catch(problem){setError(problem.message)}
    finally{setSicopBusy(false)}
  }
  async function scanBn(){
    setBnBusy(true);setError('');setMessage('');setBnPreview(null);setBnSelected(new Set());setBnPage(1)
    try{setBnPreview(await api('/imports/bn-venta-bienes/preview'))}
    catch(problem){setError(problem.message)}
    finally{setBnBusy(false)}
  }
  function toggleBn(url,checked){
    setBnSelected(current=>{const next=new Set(current);checked?next.add(url):next.delete(url);return next})
  }
  async function importBn(){
    if(bnSelected.size===0){setError('Seleccioná al menos un bien del catálogo BN para importar.');return}
    setBnImporting(true);setError('');setMessage('')
    try{
      const result=await api('/imports/bn-venta-bienes',{method:'POST',body:{urls:[...bnSelected]}})
      setMessage(`Catálogo BN importado: ${result.rows.length} filas quedaron en revisión. Aprobá cada fila antes de publicar.`)
      setBnSelected(new Set());setPage(1);setHistoryPage(1);pending.retry();pendingSummary.retry();history.retry()
    }catch(problem){setError(problem.message)}
    finally{setBnImporting(false)}
  }
  async function review(id,approve,reasonOverride){
    const reason=reasonOverride?.trim()||reasonByRow[id]?.trim()||''
    if(!approve&&!reason){setError('Escribí el motivo antes de rechazar la fila.');return}
    setBusy(true);setError('')
    try{
      await api('/imports/'+id,{method:'PATCH',body:{approve,...(!approve?{reason}:{})}})
      setReasonByRow(current=>{const next={...current};delete next[id];return next})
      setSelectedImports(current=>{const next=new Set(current);next.delete(id);return next})
      pending.retry();pendingSummary.retry();history.retry();batchDetails.retry()
    }
    catch(problem){setError(problem.message)}
    finally{setBusy(false)}
  }
  function promptReject(id){
    setDialog({title:'Motivo para desaprobar',message:'Indicá el motivo para desaprobar esta importación.',inputLabel:'Motivo',confirmLabel:'Desaprobar',onConfirm:reason=>{
      setDialog(null)
      if(!reason.trim()){setError('Escribí un motivo antes de desaprobar la fila.');return}
      review(id,false,reason.trim())
    }})
  }
  const bnVisibleItems=(bnPreview?.items||[]).filter(item=>{
    const matchesCategory=bnCategoryTab==='all'||item.category===bnCategoryTab
    const query=bnSearch.trim().toLocaleLowerCase('es-CR')
    const text=[item.title,item.location,item.typeLabel,item.code,item.year].filter(Boolean).join(' ').toLocaleLowerCase('es-CR')
    return matchesCategory&&(!query||text.includes(query))
  })
  const bnPageCount=Math.max(1,Math.ceil(bnVisibleItems.length/BN_PAGE_SIZE))
  const currentBnPage=Math.min(bnPage,bnPageCount)
  const bnPageItems=bnVisibleItems.slice((currentBnPage-1)*BN_PAGE_SIZE,currentBnPage*BN_PAGE_SIZE)
  const bnPageImportable=bnPageItems.filter(item=>item.canImport)
  function selectVisibleBn(checked){
    setBnSelected(current=>{const next=new Set(current);bnPageImportable.forEach(item=>checked?next.add(item.sourceUrl):next.delete(item.sourceUrl));return next})
  }
  function toggleImport(id,checked){
    if(checked&&!selectedImports.has(id)&&selectedImports.size>=100){setError('Podés seleccionar hasta 100 filas por operación.');return}
    setSelectedImports(current=>{const next=new Set(current);checked?next.add(id):next.delete(id);return next})
  }
  function selectCurrentPage(checked){
    const ids=pending.data?.items.map(row=>row.id)||[]
    if(checked&&ids.filter(id=>!selectedImports.has(id)).length>100-selectedImports.size){setError('Podés seleccionar hasta 100 filas por operación.');return}
    setSelectedImports(current=>{const next=new Set(current);ids.forEach(id=>checked?next.add(id):next.delete(id));return next})
  }
  function showBulkResult(result){
    const duplicates=result.skippedCount
    setMessage(`${result.approvedCount} fila(s) aprobada(s) y publicada(s).${duplicates?` ${duplicates} omitida(s) por posible duplicado; revisalas individualmente.`:""}${result.selectedCount===0?" No habia filas pendientes.":""}`)
    setSelectedImports(new Set());setPage(1);setHistoryPage(1);pending.retry();pendingSummary.retry();history.retry()
  }
  async function approveSelected(){
    const ids=[...selectedImports]
    if(!ids.length)return
    setBusy(true);setError('');setMessage('')
    try{showBulkResult(await api('/imports/approve-selected',{method:'POST',body:{ids}}))}
    catch(problem){setError(problem.message)}
    finally{setBusy(false)}
  }
  async function approveAll(){
    setDialog({title:'Publicar importaciones pendientes',message:'Se publicarán todas las filas pendientes que no coincidan con un bien existente. ¿Querés continuar?',confirmLabel:'Publicar todo',onConfirm:()=>{setDialog(null);runApproveAll()}})
  }
  async function runApproveAll(){
    setBusy(true);setError('');setMessage('')
    try{showBulkResult(await api('/imports/approve-all',{method:'POST',body:{}}))}
    catch(problem){setError(problem.message)}
    finally{setBusy(false)}
  }
  async function rejectAll(){
    setDialog({title:'Motivo para desaprobar importaciones',message:'Indicá el motivo común para desaprobar todas las importaciones pendientes.',inputLabel:'Motivo',confirmLabel:'Continuar',onConfirm:reason=>{
      setDialog(null)
      if(!reason.trim()){setError('Escribí un motivo antes de desaprobar las importaciones.');return}
      const count=pendingSummary.data?.all??'todas las'
      setDialog({title:'Confirmar desaprobación masiva',message:`Se desaprobarán ${count} importaciones pendientes de todas las categorías y páginas. Esta acción no las publicará. ¿Querés continuar?`,confirmLabel:'Desaprobar todo',danger:true,onConfirm:()=>{setDialog(null);runRejectAll(reason.trim())}})
    }})
  }
  async function runRejectAll(reason){
    setBusy(true);setError('');setMessage('')
    try{
      const result=await api('/imports/reject-all',{method:'POST',body:{reason}})
      setMessage(`${result.rejectedCount} importación(es) desaprobada(s).`)
      setSelectedImports(new Set());setPage(1);setHistoryPage(1);pending.retry();pendingSummary.retry();history.retry()
    }catch(problem){setError(problem.message)}
    finally{setBusy(false)}
  }
  return <><PageHeading title="Importación y revisión">El CSV se valida y queda pendiente de aprobación antes de publicarse.</PageHeading>
    {dialog ? <ActionDialog {...dialog} onCancel={()=>setDialog(null)} /> : null}
    <div className="import-tabs" role="tablist" aria-label="Fuentes de remates">
      <button type="button" role="tab" id="source-tab-sicop" aria-controls="source-panel-sicop"
        aria-selected={sourceTab==='sicop'} className={sourceTab==='sicop'?'import-tab active':'import-tab'}
        onClick={()=>setSourceTab('sicop')}>SICOP</button>
      <button type="button" role="tab" id="source-tab-bn" aria-controls="source-panel-bn"
        aria-selected={sourceTab==='bn'} className={sourceTab==='bn'?'import-tab active':'import-tab'}
        onClick={()=>setSourceTab('bn')}>BN Venta de Bienes</button>
      <button type="button" role="tab" id="source-tab-ccss" aria-controls="source-panel-ccss"
        aria-selected={sourceTab==='ccss'} className={sourceTab==='ccss'?'import-tab active':'import-tab'}
        onClick={()=>setSourceTab('ccss')}>CCSS</button>
      <button type="button" role="tab" id="source-tab-banco-popular" aria-controls="source-panel-banco-popular"
        aria-selected={sourceTab==='banco-popular'} className={sourceTab==='banco-popular'?'import-tab active':'import-tab'}
        onClick={()=>setSourceTab('banco-popular')}>Banco Popular</button>
    </div>
    {sourceTab==='sicop'&&<section className="card form-card stack" id="source-panel-sicop" role="tabpanel" aria-labelledby="source-tab-sicop">
      <h2>Remates públicos de SICOP</h2>
      <p>Consulta el archivo mensual de datos abiertos y muestra procedimientos de remate aún vigentes para revisión interna.</p>
      <small>La consulta no crea anuncios ni descarga fotos. Abrí el cartel en SICOP para confirmar el bien individual, precio, estado, imágenes y condiciones antes de preparar una ficha.</small>
      <div><button type="button" className="button secondary" disabled={sicopBusy} onClick={scanSicop}>{sicopBusy?'Consultando SICOP…':'Buscar remates abiertos en SICOP'}</button></div>
      {sicopPreview&&<div className="stack" role="status">
        <p>{sicopPreview.source} · archivo {sicopPreview.sourceMonth} · escaneado {new Date(sicopPreview.scannedAt).toLocaleString('es-CR')}</p>
        {sicopPreview.sourceUpdatedAt&&<small>Actualizado por la fuente: {new Date(sicopPreview.sourceUpdatedAt).toLocaleString('es-CR')}</small>}
        <p>{sicopPreview.notice}</p>
        {sicopPreview.results.length===0?<p>No aparecieron remates abiertos con fecha futura en el archivo consultado.</p>:sicopPreview.results.map(item=><article className="card form-card stack" key={item.procedureNumber}>
          <h3>{item.title}</h3>
          <p>{item.status} · apertura {new Date(item.openingAt).toLocaleString('es-CR')}</p>
          <p>Procedimiento: <strong>{item.procedureNumber}</strong> · clasificación preliminar: {item.category==='vehicle'?'vehículo':item.category==='property'?'propiedad':item.category==='mixed'?'lote mixto':'por determinar'}</p>
          {item.procedureEstimate!==null&&<small>Monto estimado del procedimiento: {item.procedureEstimate.toLocaleString('es-CR')} (confirmar moneda y alcance en el cartel; no usar como precio individual).</small>}
          {item.lineDescriptions.length>0&&<><h4>Descripción publicada en SICOP</h4><ul>{item.lineDescriptions.map((line,index)=><li key={index}>{line}</li>)}</ul></>}
          <ul>{item.listingBlockers.map((blocker,index)=><li key={index}>{blocker}</li>)}</ul>
          <a href={item.sourceUrl} target="_blank" rel="noreferrer">Abrir búsqueda pública de SICOP</a>
          <small>Buscá el número de procedimiento indicado arriba. Este resultado es un candidato informativo, no un anuncio de RemateCR.</small>
        </article>)}
        <a href={sicopPreview.sourceUrl} target="_blank" rel="noreferrer">Ver descargas del Observatorio</a>
      </div>}
    </section>}
    {sourceTab==='bn'&&<section className="card form-card stack" id="source-panel-bn" role="tabpanel" aria-labelledby="source-tab-bn">
      <h2>Catálogo BN Venta de Bienes</h2>
      <p>Consulta las propiedades y los vehículos publicados en el sitio oficial del Banco Nacional y prepara su importación para revisión.</p>
      <small>Al importar se guarda localmente la foto principal de cada bien seleccionado (sin datos de contacto). Los bienes quedan pendientes de aprobación fila por fila antes de aparecer en el catálogo.</small>
      <div><button type="button" className="button secondary" disabled={bnBusy} onClick={scanBn}>{bnBusy?'Consultando BN Venta de Bienes…':'Consultar catálogo BN'}</button></div>
      {bnPreview&&<div className="stack" role="status">
        <p>Fuente: <a href={bnPreview.sourceUrl} target="_blank" rel="noreferrer">BN Venta de Bienes</a> · escaneado {new Date(bnPreview.scannedAt).toLocaleString('es-CR')}</p>
        <p>{bnPreview.counts.importable} bienes importables · {bnPreview.counts.property} propiedades · {bnPreview.counts.vehicle} vehículos (total detectado: {bnPreview.counts.total})</p>
        <small>{bnPreview.notice}</small>
        {bnPreview.warnings?.length>0&&<ul>{bnPreview.warnings.map((warning,index)=><li key={index}>{warning}</li>)}</ul>}
        {bnPreview.items.length===0?<p>No se detectaron bienes en el catálogo consultado.</p>:<>
          <div className="import-tabs" role="tablist" aria-label="Categoría del catálogo BN">
            {[['all','Todos'],['property','Inmuebles'],['vehicle','Vehículos']].map(([tab,label])=>{
              const count=tab==='all'?bnPreview.items.length:bnPreview.items.filter(item=>item.category===tab).length
              return <button type="button" role="tab" id={`bn-tab-${tab}`} aria-controls="bn-catalog-panel" key={tab}
                aria-selected={bnCategoryTab===tab} className={bnCategoryTab===tab?'import-tab active':'import-tab'}
                onClick={()=>{setBnCategoryTab(tab);setBnPage(1)}}>{label}<span className="import-tab-count">{count}</span></button>
            })}
          </div>
          <div className="import-review-results" role="tabpanel" id="bn-catalog-panel" aria-labelledby={`bn-tab-${bnCategoryTab}`}>
            <label className="field import-search"><span>Buscar bienes</span>
              <input type="search" maxLength={120} value={bnSearch} placeholder="Nombre, ubicación, código o año" onChange={event=>{setBnSearch(event.target.value);setBnPage(1)}}/>
            </label>
            <div className="import-table-toolbar">
              <label className="check-field"><input type="checkbox" disabled={bnPageImportable.length===0}
                checked={bnPageImportable.length>0&&bnPageImportable.every(item=>bnSelected.has(item.sourceUrl))}
                onChange={event=>selectVisibleBn(event.target.checked)}/> Seleccionar importables de esta página</label>
              <div className="action-group"><span className="import-selection-count">{bnSelected.size} seleccionado(s)</span>
                <button type="button" className="button primary" disabled={bnImporting||bnSelected.size===0} onClick={importBn}>
                  {bnImporting?'Importando…':`Importar seleccionados (${bnSelected.size})`}</button></div>
            </div>
            {bnVisibleItems.length===0?<p className="import-empty">No hay bienes que coincidan con estos filtros.</p>:<>
            <div className="import-table-scroll">
              <table className="import-table bn-import-table"><thead><tr><th scope="col"><span className="sr-only">Seleccionar</span></th><th scope="col">Bien</th><th scope="col">Categoría</th><th scope="col">Ubicación y datos</th><th scope="col">Precio</th><th scope="col">Fotos</th><th scope="col">Estado</th><th scope="col">Fuente</th></tr></thead>
                <tbody>{bnPageItems.map(item=><tr key={item.sourceUrl}>
                  <td><input type="checkbox" aria-label={`Incluir ${item.title} en la importación`} disabled={!item.canImport} checked={bnSelected.has(item.sourceUrl)}
                    onChange={event=>toggleBn(item.sourceUrl,event.target.checked)}/></td>
                  <td className="import-item-cell"><details><summary>{item.title}</summary><div className="import-row-details">
                    <p>{item.category==='vehicle'?'Vehículo':'Propiedad'}{item.typeLabel&&item.category==='property'?` · ${item.typeLabel}`:''}{item.code?` · Código ${item.code}`:''}</p>
                    <a href={item.sourceUrl} target="_blank" rel="noreferrer">Ver ficha original en BN Venta de Bienes</a>
                  </div></details></td>
                  <td>{item.category==='vehicle'?'Vehículo':'Propiedad'}</td>
                  <td>{item.location||'No informada'}{item.year?` · Año ${item.year}`:''}{item.discountPercent!==null&&item.discountPercent!==undefined?` · ${item.discountPercent}% descuento`:''}</td>
                  <td className="import-price">{item.price!==null&&item.price!==undefined?`CRC ${item.price.toLocaleString('es-CR')}`:'No indicado'}</td>
                  <td>{item.imageUrls?.length? <div className="bn-import-photos">{item.imageUrls.slice(0,3).map((url,index)=><a key={url} href={url} target="_blank" rel="noreferrer" aria-label={`Abrir foto ${index+1} de ${item.title}`}><img src={url} alt="" loading="lazy"/></a>)}{item.imageUrls.length>3&&<span>+{item.imageUrls.length-3}</span>}</div>:'-'}</td>
                  <td>{item.canImport?'Importable':'Falta precio'}</td><td><a href={item.sourceUrl} target="_blank" rel="noreferrer">Ficha BN</a></td>
                </tr>)}</tbody>
              </table>
            </div>
            <Pagination page={currentBnPage} nextPage={currentBnPage<bnPageCount?currentBnPage+1:null} onChange={setBnPage}/>
            </>}
          </div>
        </>}
      </div>}
    </section>}
    {sourceTab==='ccss'&&<ExternalCatalogPanel
      catalog="ccss"
      title="Catálogo de propiedades de la CCSS"
      description="Consulta las propiedades que la Caja Costarricense de Seguro Social publica en sus catálogos IVM y Activos / SEM."
      onImported={()=>{setPage(1);setHistoryPage(1);pending.retry();pendingSummary.retry();history.retry()}}
    />}
    {sourceTab==='banco-popular'&&<ExternalCatalogPanel
      catalog="banco-popular"
      title="Bienes adjudicados del Banco Popular"
      description="Consulta inmuebles y vehículos publicados por el Banco Popular, con revisión de categoría, estado, precio, descripción e imagen antes de importarlos."
      onImported={()=>{setPage(1);setHistoryPage(1);pending.retry();pendingSummary.retry();history.retry()}}
    />}
    <form className="card form-card stack" onSubmit={submit}>
      <label className="field">Nombre de la fuente<input required maxLength={120} value={sourceName} onChange={e=>setSourceName(e.target.value)}/></label>
      <label className="field">Seleccionar archivo CSV<input type="file" accept=".csv,text/csv" onChange={loadCsv}/></label>
      <label className="field">Contenido CSV<textarea required rows={8} value={csv} onChange={e=>setCsv(e.target.value)} /></label>
      <small>Columnas requeridas: title, category, summary, price, sourceUrl. Categoría vehicle o property. Máximo 500.000 bytes y 500 filas. Usá enlaces HTTPS cuya publicación esté autorizada.</small>
      <div><button className="button primary" disabled={busy}>Validar y enviar a revisión</button></div>
    </form>
    {message&&<p role="status">{message}</p>}{error&&<p role="alert" className="inline-error">{error}</p>}
    <section className="card import-review-panel" aria-labelledby="pending-imports-heading">
      <div className="import-review-heading"><div><h2 id="pending-imports-heading">Filas pendientes</h2><p>Filtrá, revisá y aprobá los bienes recibidos.</p></div>
        <div className="action-group"><button type="button" className="button secondary import-reject-row" disabled={busy||pendingSummary.data?.all===0} onClick={rejectAll}>Desaprobar todas</button>
          <button type="button" className="button secondary" disabled={busy} onClick={approveAll}>Aprobar todas</button></div>
      </div>
      <div className="import-tabs" role="tablist" aria-label="Categoría de importaciones">
        {[['all','Todas','all'],['property','Inmuebles','property'],['vehicle','Vehículos','vehicle']].map(([tab,label,countKey])=><button type="button" role="tab" id={`pending-import-tab-${tab}`} aria-controls="pending-imports-panel" key={tab}
          aria-selected={categoryTab===tab} className={categoryTab===tab?'import-tab active':'import-tab'}
          onClick={()=>{setCategoryTab(tab);setPage(1);setSelectedImports(new Set())}}>
          {label}<span className="import-tab-count">{pendingSummary.data?.[countKey]??'—'}</span>
        </button>)}
      </div>
      <div className="import-review-results" role="tabpanel" id="pending-imports-panel" aria-labelledby={`pending-import-tab-${categoryTab}`}>
      <label className="field import-search"><span>Buscar importaciones</span>
        <input type="search" maxLength={120} value={importSearch} placeholder="Título, fuente o descripción"
          onChange={event=>{setImportSearch(event.target.value);setPage(1);setSelectedImports(new Set())}} />
      </label>
      {pending.pending?<Loading label="Cargando filas"/>:pending.error?<Problem error={pending.error} retry={pending.retry}/>:<>
        <div className="import-table-toolbar">
          <label className="check-field"><input type="checkbox" checked={pending.data.items.length>0&&pending.data.items.every(row=>selectedImports.has(row.id))} onChange={event=>selectCurrentPage(event.target.checked)}/> Seleccionar esta página</label>
          <div className="action-group">
            <span className="import-selection-count">{selectedImports.size} seleccionada(s)</span>
            <button type="button" className="button primary" disabled={busy||selectedImports.size===0} onClick={approveSelected}>Aprobar seleccionadas</button>
          </div>
        </div>
        {pending.data.items.length===0?<p className="import-empty">No hay filas pendientes para estos filtros.</p>:<div className="import-table-scroll">
          <table className="import-table"><thead><tr><th scope="col"><span className="sr-only">Seleccionar</span></th><th scope="col">Bien</th><th scope="col">Categoría</th><th scope="col">Precio</th><th scope="col">Fuente</th><th scope="col">Ingreso</th><th scope="col">Revisión</th></tr></thead>
            <tbody>{pending.data.items.map(row=><tr key={row.id}>
              <td><input type="checkbox" aria-label={`Seleccionar ${row.title}`} checked={selectedImports.has(row.id)} onChange={event=>toggleImport(row.id,event.target.checked)}/></td>
              <td className="import-item-cell"><details><summary>{row.title}</summary><div className="import-row-details"><p>{row.summary}</p>
                {row.imageIds?.length>0&&<div className="import-thumb-row">{row.imageIds.map(imageId=><img key={imageId} className="import-thumb" src={`/api/v1/imports/${row.id}/images/${imageId}`} alt={`Fotografía pendiente de ${row.title}`}/>)}</div>}
                <a href={row.sourceUrl} target="_blank" rel="noreferrer">Revisar fuente original</a>
                <label className="field">Motivo del rechazo<textarea rows={2} maxLength={500} placeholder="Obligatorio para rechazar" value={reasonByRow[row.id]||''}
                  onChange={event=>setReasonByRow(current=>({...current,[row.id]:event.target.value}))}/></label>
                <button type="button" className="button secondary" disabled={busy||!reasonByRow[row.id]?.trim()} onClick={()=>review(row.id,false)}>Rechazar</button>
              </div></details></td>
              <td>{row.category==='vehicle'?'Vehículo':'Inmueble'}</td><td className="import-price">₡{row.price.toLocaleString('es-CR')}</td>
              <td>{row.sourceName}</td><td>{row.submissionMethod==='workflow'?'n8n':'Manual'}</td>
              <td><div className="action-group import-row-actions">
                <button type="button" className="button primary import-approve-row" disabled={busy} onClick={()=>review(row.id,true)}>Aprobar</button>
                <button type="button" className="button secondary import-reject-row" disabled={busy} onClick={()=>promptReject(row.id)}>Desaprobar</button>
              </div></td>
            </tr>)}</tbody>
          </table>
        </div>}
      </>}
      </div>
      <small className="import-review-note">Las filas aprobadas se publican en el catálogo. Las posibles coincidencias se omiten para revisión individual.</small>
    </section>
    {!pending.pending&&!pending.error&&<Pagination page={page} nextPage={pending.data.nextPage} onChange={setPage}/>}
    <details className="card import-history-panel">
      <summary className="import-history-summary"><span>Importaciones recientes</span><small>Consultar historial</small></summary>
      <div className="stack">
    {history.pending?<Loading label="Cargando historial"/>:history.error?<Problem error={history.error} retry={history.retry}/>:history.data.items.length===0?<p>Aún no hay importaciones registradas.</p>:history.data.items.map(batch=>
      <article className="card form-card stack" key={batch.id}>
        <h3>{batch.sourceName}</h3>
        <p>{batch.status==='reviewed'?'Resuelta':'En revisión'} · recibida {new Date(batch.createdAt).toLocaleString('es-CR')}</p>
        <p>{batch.submissionMethod==='workflow'?'Enviado por n8n':'Enviado por administrador'} · {batch.totalRows} filas · {batch.pendingRows} pendientes · {batch.publishedRows} publicadas · {batch.rejectedRows} rechazadas</p>
        {batch.lastReviewedAt&&<small>Última revisión: {new Date(batch.lastReviewedAt).toLocaleString('es-CR')}</small>}
        <button type="button" className="button secondary" aria-expanded={openBatch===batch.id}
          onClick={()=>setOpenBatch(openBatch===batch.id?null:batch.id)}>
          {openBatch===batch.id?'Ocultar detalle':'Ver decisiones por fila'}
        </button>
        {openBatch===batch.id&&<div className="stack" aria-live="polite">
          {batchDetails.pending?<Loading label="Cargando detalle"/>:batchDetails.error?<Problem error={batchDetails.error} retry={batchDetails.retry}/>:batchDetails.data?.batch.items.map(item=><div className="card" key={item.id}>
            <strong>Fila {item.rowNumber}: {item.title}</strong>
            <p>{item.category} · ₡{item.price.toLocaleString('es-CR')} · {item.status==='published'?'Publicada':item.status==='rejected'?'Rechazada':'Pendiente de revisión'}</p>
            <p>{item.summary||'Sin resumen'}</p>
            {item.imageIds?.length>0&&<div className="import-thumb-row">{item.imageIds.map(imageId=><img key={imageId} className="import-thumb" src={`/api/v1/imports/${item.id}/images/${imageId}`} alt={`Fotografía de ${item.title}`}/>)}</div>}
            <a href={item.sourceUrl} target="_blank" rel="noreferrer">Abrir fuente original</a>
            {item.reviewedAt&&<small>Revisada por {item.reviewedBy||'cuenta no disponible'} el {new Date(item.reviewedAt).toLocaleString('es-CR')}</small>}
            {item.reviewNote&&<p>Motivo registrado: {item.reviewNote}</p>}
          </div>)}</div>}
      </article>)}
    {!history.pending&&!history.error&&<Pagination page={historyPage} nextPage={history.data.nextPage} onChange={setHistoryPage}/>}</div>
    </details>
  </>
}

export function DocumentReview(){
  const [page,setPage]=useState(1)
  const [historyPage,setHistoryPage]=useState(1)
  const [reasonByDocument,setReasonByDocument]=useState({})
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const drafts=useRemote('/document-drafts?page='+page)
  const history=useRemote('/document-drafts/history?page='+historyPage)
  async function submit(event){
    event.preventDefault();setBusy(true);setError('');setMessage('')
    const form=event.currentTarget
    const file=new FormData(form).get('pdf')
    try{await uploadPdf('/agents/extract',file);form.reset();drafts.retry();history.retry();setMessage('PDF recibido. Revisá las citas y los campos antes de resolver el borrador.')}
    catch(problem){setError(problem.message);drafts.retry();history.retry()}
    finally{setBusy(false)}
  }
  async function review(id,status){
    const reason=reasonByDocument[id]?.trim()||''
    if(status==='rejected'&&!reason){setError('Escribí el motivo antes de rechazar el documento.');return}
    setBusy(true);setError('')
    try{
      await api('/document-drafts/'+id,{method:'PATCH',body:{status,...(status==='rejected'?{reason}:{})}})
      setReasonByDocument(current=>{const next={...current};delete next[id];return next})
      drafts.retry();history.retry()
    }
    catch(problem){setError(problem.message)}
    finally{setBusy(false)}
  }  return <><PageHeading title="Revisión de documentos">Los campos extraídos esperan aprobación humana antes de usarse.</PageHeading>
    <form className="card form-card stack" onSubmit={submit}>
      <label className="field">PDF autorizado<input required type="file" name="pdf" accept="application/pdf,.pdf" /></label>
      <small>Máximo 8 MB y 100 páginas. Solo se extrae texto seleccionable. El documento se guarda en almacenamiento privado.</small>
      <div><button className="button primary" disabled={busy}>Enviar para extracción</button></div>
    </form>
    {message&&<p role="status">{message}</p>}{error&&<p role="alert" className="inline-error">{error}</p>}
    <h2>Borradores pendientes</h2>
    {drafts.pending?<Loading label="Cargando borradores"/>:drafts.error?<Problem error={drafts.error} retry={drafts.retry}/>:<>
      {drafts.data.items.map(document=><article className="card form-card stack" key={document.id}>
        <h3>{document.originalName}</h3><small>{document.pageCount} páginas · {new Date(document.createdAt).toLocaleDateString('es-CR')}</small>
        <dl className="totals-list">{Object.entries(document.fields).filter(([key])=>!['evidence','uncertain'].includes(key)).map(([key,value])=>
          <div key={key}><dt>{key}</dt><dd>{value??'No consta'}</dd></div>)}</dl>
        <h4>Referencias para verificar</h4><ul>{document.fields.evidence?.map((item,index)=>
          <li key={index}>Página {item.page} · {item.field}: “{item.excerpt}”</li>)}</ul>
        {document.fields.uncertain?.length>0&&<p>Datos inciertos: {document.fields.uncertain.join(', ')}</p>}
        <label className="field">Motivo del rechazo (obligatorio para rechazar)
          <textarea rows={2} maxLength={500} value={reasonByDocument[document.id]||''}
            onChange={event=>setReasonByDocument(current=>({...current,[document.id]:event.target.value}))}/>
        </label>
        <div className="action-group"><button className="button primary" disabled={busy} onClick={()=>review(document.id,'approved')}>Aprobar borrador</button>
          <button className="button secondary" disabled={busy||!reasonByDocument[document.id]?.trim()} onClick={()=>review(document.id,'rejected')}>Rechazar</button></div>
      </article>)}
      {!drafts.data.items.length&&<p>No hay documentos pendientes.</p>}
      <Pagination page={page} nextPage={drafts.data.nextPage} onChange={setPage}/></>}
    <h2>Documentos revisados</h2>
    {history.pending?<Loading label="Cargando historial de documentos"/>:history.error?<Problem error={history.error} retry={history.retry}/>:history.data.items.length===0?<p>Aún no hay documentos revisados.</p>:history.data.items.map(document=><article className="card form-card stack" key={document.id}>
      <h3>{document.originalName}</h3>
      <p>{document.status==='approved'?'Aprobado':'Rechazado'} · enviado {new Date(document.createdAt).toLocaleString('es-CR')}</p>
      {document.reviewedAt&&<small>Revisado por {document.reviewedBy||'cuenta no disponible'} el {new Date(document.reviewedAt).toLocaleString('es-CR')}</small>}
      {document.reviewNote&&<p>Motivo registrado: {document.reviewNote}</p>}
    </article>)}
    {!history.pending&&!history.error&&<Pagination page={historyPage} nextPage={history.data.nextPage} onChange={setHistoryPage}/>}
  </>
}

export function DocumentQuestion(){
  const [answer,setAnswer]=useState(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  async function submit(event){
    event.preventDefault();setBusy(true);setError('');setAnswer(null)
    const query=new FormData(event.currentTarget).get('query')
    try{setAnswer(await api('/agents/rag',{method:'POST',body:{query}}))}
    catch(problem){setError(problem.message)}
    finally{setBusy(false)}
  }  return <><PageHeading title="Consultar documentos">Respuestas basadas en PDFs aprobados con citas por página.</PageHeading>
    <form className="card form-card stack" onSubmit={submit}>
      <label className="field">Pregunta<input name="query" required minLength={3} maxLength={500} /></label>
      <small>La pregunta y los fragmentos recuperados se envían al proveedor de IA configurado. No incluyás datos personales.</small>
      <div><button className="button primary" disabled={busy}>{busy?'Consultando…':'Buscar en documentos aprobados'}</button></div>
    </form>
    {error&&<p role="alert" className="inline-error">{error}</p>}
    {answer&&<section className="card form-card stack" role="status"><p>{answer.answer}</p>
      {answer.citations.length>0&&<><h2>Referencias</h2><ul>{answer.citations.map((cite,index)=>
        <li key={index}>{cite.document}, página {cite.page}: “{cite.excerpt}”</li>)}</ul></>}
    </section>}
  </>
}
