import {CheckCircle2, CircleAlert, CircleDashed, Link2} from 'lucide-react'
import {useState} from 'react'
import {api} from '../api/client.js'
import {useRemote} from '../api/useRemote.js'
import {displayDate} from '../app/format.js'
import {Loading,PageHeading,Pagination,Problem} from '../components/ui.jsx'

function State({configured,connectionChecked}){
  if(connectionChecked)return <span className="badge"><CheckCircle2 size={15} aria-hidden="true"/>Conexión comprobada</span>
  if(configured)return <span className="badge"><CircleDashed size={15} aria-hidden="true"/>Configurado; falta comprobar</span>
  return <span className="badge"><CircleAlert size={15} aria-hidden="true"/>Pendiente de configuración</span>
}

export function IntegrationReadiness(){
  const remote=useRemote('/admin/integrations')
  const [executionPage,setExecutionPage]=useState(1)
  const executions=useRemote('/admin/integrations/ai-executions?page='+executionPage+'&limit=20')
  const [aiCheck,setAiCheck]=useState({pending:false,data:null,error:null})
  async function checkAi(){
    setAiCheck({pending:true,data:null,error:null})
    try{setAiCheck({pending:false,data:await api('/admin/integrations/ai-check',{method:'POST',body:{}}),error:null})}
    catch(error){setAiCheck({pending:false,data:null,error:error.message})}
  }
  return <>
    <PageHeading title="Integraciones y preparación">Revisá la configuración local y probá la IA con una consulta sintética. Este panel nunca revela valores secretos.</PageHeading>
    {remote.pending?<Loading label="Consultando configuración"/>:remote.error?<Problem error={remote.error} retry={remote.retry}/>:<>
      <section className="card form-card stack">
        <h2>Entorno actual</h2>
        <p>Modo: <strong>{remote.data.environment==='production'?'Producción':'Desarrollo'}</strong></p>
        <p>Base de datos: <strong>{remote.data.database.provider==='postgresql'?'PostgreSQL':'PGlite local'}</strong></p>
        <p>Datos de demostración: <strong>{remote.data.database.demoData?'Activos':'Desactivados'}</strong></p>
      </section>
      <div className="stack integration-list">
        {remote.data.integrations.map(item=><article className="card form-card stack" key={item.id}>
          <div className="section-heading"><h2><Link2 size={18} aria-hidden="true"/> {item.name}</h2><State configured={item.configured} connectionChecked={item.connectionChecked||(item.id==='ai'&&Boolean(aiCheck.data))}/></div>
          <p>{item.id==='ai'&&aiCheck.data?`La prueba sintética respondió correctamente con ${aiCheck.data.provider.id} (${aiCheck.data.provider.model}).`:item.detail}</p>
          {item.id==='ai'?<>
            <p>La prueba envía datos sintéticos. Si los proveedores gratuitos fallan, DeepSeek puede generar cargos por consumo.</p>
            <div><button className="button secondary" type="button" disabled={!item.configured||aiCheck.pending} onClick={checkAi}>{aiCheck.pending?'Comprobando…':'Probar conexión de IA'}</button></div>
            {aiCheck.data?<p role="status">Orden de prueba: {aiCheck.data.attempts.map(provider=>provider.id).join(' → ')}.</p>:null}
            {aiCheck.error?<p className="inline-error" role="alert">{aiCheck.error}</p>:null}
          </>:null}
        </article>)}
      </div>
      <section className="card form-card stack">
        <div><h2>Actividad reciente de IA</h2><p>Registro técnico sin consultas, documentos ni identificadores de usuario.</p></div>
        {executions.pending?<Loading label="Cargando actividad de IA"/>:executions.error?<Problem error={executions.error} retry={executions.retry}/>:executions.data.items.length===0?<p>Aún no hay ejecuciones registradas.</p>:<>
          <ol className="ai-execution-list">
            {executions.data.items.map((item,index)=><li key={item.startedAt+item.agentCode+index}>
              <div><strong>{item.agentCode}</strong><span>{item.provider==='deepseek'?'DeepSeek':item.provider==='backup'?'Respaldo':item.provider==='primary'?'Principal':'Sin identificar'} · {item.model}</span></div>
              <div><span>{item.status==='succeeded'?'Correcta':item.status==='in_progress'?'En curso':'Fallida'} · {item.resultCode||'sin código'}</span><time dateTime={item.startedAt}>{displayDate(item.startedAt)}</time></div>
            </li>)}
          </ol>
          <Pagination page={executionPage} nextPage={executions.data.nextPage} onChange={setExecutionPage}/>
        </>}
      </section>
    </>}
  </>
}
