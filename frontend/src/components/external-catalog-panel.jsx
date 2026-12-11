import {useState} from 'react'
import {api} from '../api/client.js'
import {Pagination} from './ui.jsx'

const PAGE_SIZE=10
const SELECTION_LIMIT=30

export function ExternalCatalogPanel({catalog,title,description,onImported}){
  const [loading,setLoading]=useState(false)
  const [importing,setImporting]=useState(false)
  const [preview,setPreview]=useState(null)
  const [selected,setSelected]=useState(()=>new Set())
  const [categoryTab,setCategoryTab]=useState('all')
  const [search,setSearch]=useState('')
  const [page,setPage]=useState(1)
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')

  async function scan(){
    setLoading(true);setError('');setMessage('');setSelected(new Set());setPage(1)
    try{setPreview(await api('/imports/public-catalogs/'+catalog+'/preview'))}
    catch(problem){setPreview(null);setError(problem.message)}
    finally{setLoading(false)}
  }
  function toggleItem(id,checked){
    setSelected(current=>{
      const next=new Set(current)
      if(checked){
        if(!next.has(id)&&next.size>=SELECTION_LIMIT){setError('Podés seleccionar hasta '+SELECTION_LIMIT+' bienes por operación.');return current}
        next.add(id)
      }else next.delete(id)
      return next
    })
  }
  function selectCurrentPage(checked,pageItems,importableOnPage){
    const newSelections=importableOnPage.filter(item=>checked&&!selected.has(item.itemId))
    if(checked&&selected.size+newSelections.length>SELECTION_LIMIT){
      setError('Podés seleccionar hasta '+SELECTION_LIMIT+' bienes por operación.')
      return
    }
    setSelected(previous=>{
      const next=new Set(previous)
      pageItems.filter(item=>item.canImport).forEach(item=>checked?next.add(item.itemId):next.delete(item.itemId))
      return next
    })
  }
  async function importSelected(){
    if(selected.size===0)return
    setImporting(true);setError('');setMessage('')
    try{
      const result=await api('/imports/public-catalogs/'+catalog,{method:'POST',body:{ids:[...selected]}})
      setMessage(result.rows.length+' bien(es) enviados a revisión. Abrí cada ficha pendiente y aprobala antes de publicarla.')
      setSelected(new Set())
      await onImported?.()
    }catch(problem){setError(problem.message)}
    finally{setImporting(false)}
  }

  const visibleItems=(preview?.items||[]).filter(item=>{
    const matchesCategory=categoryTab==='all'||item.category===categoryTab
    const query=search.trim().toLocaleLowerCase('es-CR')
    const itemText=[item.title,item.location,item.typeLabel,item.code,item.statusLabel,item.description,item.summary].filter(Boolean).join(' ').toLocaleLowerCase('es-CR')
    return matchesCategory&&(!query||itemText.includes(query))
  })
  const pageCount=Math.max(1,Math.ceil(visibleItems.length/PAGE_SIZE))
  const currentPage=Math.min(page,pageCount)
  const pageItems=visibleItems.slice((currentPage-1)*PAGE_SIZE,currentPage*PAGE_SIZE)
  const importableOnPage=pageItems.filter(item=>item.canImport)
  const sourceLabel=preview?.source||title

  return <section className="card form-card stack" id={'source-panel-'+catalog} role="tabpanel" aria-labelledby={'source-tab-'+catalog}>
    <h2>{title}</h2>
    <p>{description}</p>
    <small>Solo se muestran datos y fotografías publicados por la fuente. Al importarlos, se guardan en revisión y no aparecen en el catálogo público hasta que una persona administradora los aprueba. Revisá el enlace original antes de publicar.</small>
    <div><button type="button" className="button secondary" disabled={loading} onClick={scan}>{loading?'Consultando '+sourceLabel+'…':'Consultar '+sourceLabel}</button></div>
    {error&&<p role="alert" className="inline-error">{error}</p>}
    {message&&<p role="status">{message}</p>}
    {preview&&<div className="stack">
      <p>Fuente: <a href={preview.sourceUrl} target="_blank" rel="noreferrer">{preview.source}</a> · consulta {new Date(preview.scannedAt).toLocaleString('es-CR')}</p>
      <p>{preview.counts.importable} importables · {preview.counts.property} inmuebles · {preview.counts.vehicle} vehículos · {preview.counts.total} fichas consultadas</p>
      <small>{preview.notice}</small>
      {preview.counts.upcoming>0&&<p role="note">{preview.counts.upcoming} ficha(s) aparecen como próximamente en venta; quedan visibles para consulta y deshabilitadas para importar.</p>}
      {preview.warnings?.length>0&&<ul>{preview.warnings.map((warning,index)=><li key={index}>{warning}</li>)}</ul>}
      {preview.items.length===0?<p>No se detectaron fichas en el catálogo consultado.</p>:<>
        <div className="import-tabs" role="tablist" aria-label={'Categoría de '+preview.source}>
          {[['all','Todos'],['property','Inmuebles'],['vehicle','Vehículos']].map(([tab,label])=>{
            const count=tab==='all'?preview.items.length:preview.items.filter(item=>item.category===tab).length
            return <button type="button" role="tab" id={catalog+'-tab-'+tab} aria-controls={catalog+'-catalog-panel'} key={tab}
              aria-selected={categoryTab===tab} className={categoryTab===tab?'import-tab active':'import-tab'}
              onClick={()=>{setCategoryTab(tab);setPage(1)}}>{label}<span className="import-tab-count">{count}</span></button>
          })}
        </div>
        <div className="import-review-results" role="tabpanel" id={catalog+'-catalog-panel'} aria-labelledby={catalog+'-tab-'+categoryTab}>
          <label className="field import-search"><span>Buscar bienes</span>
            <input type="search" maxLength={120} value={search} placeholder="Nombre, ubicación, código o estado"
              onChange={event=>{setSearch(event.target.value);setPage(1)}}/>
          </label>
          <div className="import-table-toolbar">
            <label className="check-field"><input type="checkbox" disabled={importableOnPage.length===0}
              checked={importableOnPage.length>0&&importableOnPage.every(item=>selected.has(item.itemId))}
              onChange={event=>selectCurrentPage(event.target.checked,pageItems,importableOnPage)}/> Seleccionar importables de esta página</label>
            <div className="action-group"><span className="import-selection-count">{selected.size} seleccionado(s)</span>
              <button type="button" className="button primary" disabled={importing||selected.size===0} onClick={importSelected}>
                {importing?'Importando…':'Importar seleccionados ('+selected.size+')'}</button></div>
          </div>
          {visibleItems.length===0?<p className="import-empty">No hay bienes que coincidan con estos filtros.</p>:<>
            <div className="import-table-scroll">
              <table className="import-table bn-import-table"><thead><tr>
                <th scope="col"><span className="sr-only">Seleccionar</span></th><th scope="col">Bien</th>
                <th scope="col">Categoría</th><th scope="col">Ubicación y datos</th><th scope="col">Precio</th>
                <th scope="col">Fotos</th><th scope="col">Estado</th><th scope="col">Fuente</th>
              </tr></thead><tbody>{pageItems.map(item=><tr key={item.itemId}>
                <td><input type="checkbox" aria-label={'Incluir '+item.title+' en la importación'} disabled={!item.canImport}
                  checked={selected.has(item.itemId)} onChange={event=>toggleItem(item.itemId,event.target.checked)}/></td>
                <td className="import-item-cell"><details><summary>{item.title}</summary><div className="import-row-details">
                  <p>{item.description||item.summary}</p>
                  {item.unavailableReason&&<p>{item.unavailableReason}</p>}
                  <a href={item.sourceUrl} target="_blank" rel="noreferrer">Abrir ficha original de {preview.source}</a>
                </div></details></td>
                <td>{item.category==='vehicle'?'Vehículo':item.typeLabel||'Inmueble'}</td>
                <td>{item.location||'No informada'}{item.year?' · Año '+item.year:''}{item.discountPercent!==null&&item.discountPercent!==undefined?' · '+item.discountPercent+'% descuento':''}</td>
                <td className="import-price">{item.price!==null&&item.price!==undefined?'₡'+item.price.toLocaleString('es-CR'):'No indicado'}</td>
                <td>{item.imageUrls?.length?<div className="bn-import-photos">{item.imageUrls.slice(0,3).map((url,index)=><a key={url} href={url} target="_blank" rel="noreferrer" aria-label={'Abrir foto '+(index+1)+' de '+item.title}><img src={url} alt="" loading="lazy"/></a>)}</div>:'-'}</td>
                <td>{item.canImport?'En venta · importable':item.statusLabel||'No confirmado'}</td>
                <td><a href={item.sourceUrl} target="_blank" rel="noreferrer">Ficha original</a></td>
              </tr>)}</tbody></table>
            </div>
            <Pagination page={currentPage} nextPage={currentPage<pageCount?currentPage+1:null} onChange={setPage}/>
          </>}
        </div>
      </>}
    </div>}
  </section>
}
