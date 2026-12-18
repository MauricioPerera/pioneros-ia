import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
export function adapt(read,root=new URL('.',import.meta.url)){
 const changed=new Map()
 const get=path=>changed.get(path)??read(path)
 function replace(path,from,to){
   const src=get(path)
   if(src.split(from).length!==2)throw Error('Código de origen incompatible en '+path+' '+from.slice(0,35))
   changed.set(path,src.replace(from,()=>to))
 }
 replace('scripts/recovery.mjs',`export async function readTables(definitions,query){`,`export async function readTables(definitions,query){
  for(let i=0;i<3;i++){
    try{return await snapshotTables(definitions,query)}
    catch(e){if(!e.retrySnapshot||i===2)throw e}
  }
}
async function snapshotTables(definitions,query){`)
 replace('scripts/recovery.mjs',`requireThat(count[0]?.total===rows.length,'La tabla cambió mientras se copiaba.')`,`const keys=new Set(rows.map(row=>JSON.stringify(key.map(k=>row[columns.indexOf(k)]))))
    if(count[0]?.total!==rows.length||keys.size!==rows.length)throw Object.assign(Error('La tabla cambió mientras se copiaba.'),{retrySnapshot:true})`)
 function use(path,line){changed.set(path,line+'\n'+get(path))}
 for(const n of ['contexto.mjs','cambios.mjs'])changed.set('src/'+n,readFileSync(new URL(n,root),'utf8').replaceAll('\r\n','\n'))
 const catalog='src/catalog.mjs',store='src/store.mjs',mobile='src/mobile.mjs',model='src/mobile-model.mjs',reader='src/reader.mjs',protocol='src/protocol.mjs'
 if(get(store).includes('if(custom)return custom.mod.read('))replace(store,'if(custom)return custom.mod.read(','if(custom)return await custom.mod.read(')
 if(get(catalog).includes('files:512,entries:2500'))replace(catalog,'files:512,entries:2500','files:8192,entries:10000')
 use(catalog,"import {imported} from './contexto.mjs'")
 replace(catalog,'async function records(state){','async function records(state,includeContext=false){')
 replace(catalog,'filter(([,item])=>item)','filter(([,item])=>item&&(includeContext||!imported(item)))')
 use(store,"import {imported,ingest,consult,privateReader} from './contexto.mjs'\nimport {prepareChange,changeName} from './cambios.mjs'")
 replace(store,'const args=input','const args=input,update=name===changeName')
 replace(store,'}else if(!custom)validateRead','}else if(!custom&&!update)validateRead')
 replace(store,'const state=await index.snapshot(head)',`const state=await index.snapshot(head)
    if(update)return await prepareChange({repo,index,state,env},access,input)
    if(write){
      const saved=await ingest(env,access,input,args,name,index,state)
      if(saved)return saved
    }
    if(name==='folio_search'||name==='folio_read_text'){
      const found=await consult(env,access,name,input,index,state)
      if(found)return found
    }`)
 replace(store,'if(!kind||history','if(imported(a)||imported(b))continue\n      if(!kind||history')
 replace(store,'}else if(list[0].parents.length)fail(\'LIMIT\')',"}else if(list[0].parents.length)start=1")
 replace(store,'const end=Math.min(list.length,start+5)','const end=Math.min(list.length,start+5)')
 replace(store,'return respond(result)\n  }finally',`if(name==='folio_contract'&&privateReader(access)){
      result.contexto={version:'0.12.0',privado:true,porMensajeEnGit:false,busquedaContenido:true}
      result.lectura='Consulta WhatsApp con folio_search entidad whatsapp-personal, q con palabras del mensaje o la transcripción, nombre o nombre + audio. Combina términos sin tildes en cualquier orden. Lee con folio_read_text. No publiques datos privados. Para cambios solicitados usa folio_propose_update y espera la aprobación del titular.'
    }
    return respond(result)
  }finally`)
 use(protocol,"import {proposalTools} from './cambios.mjs'")
 replace(protocol,"version:'0.11.0'","version:'0.12.0'")
 replace(protocol,'return [...base,...extra.map(x=>x.tool)]','return [...base,...extra.map(x=>x.tool),...proposalTools(access,base)]')
 use(model,"import {imported} from './contexto.mjs'")
 replace(model,'if(!draftOnly(item))return false','if(imported(item)||!draftOnly(item))return false')
 use(mobile,"import {reviewChange} from './cambios.mjs'")
 replace(mobile,'const path=url.pathname',`const path=url.pathname
  if(!url.search&&/^\\/f\\/propuesta\\/[a-f0-9]{64}$/.test(path))return {action:'propuesta',id:path.split('/').at(-1)}`)
 replace(mobile,'const load=async id=>{',`if(action==='propuesta'){
      const {item,data}=await reviewChange(ctx,route.id)
      const ticket=await issue(env,ctx.state,item,null,data)
      return render('preview',{ticket,data,item,head})
    }
    const load=async id=>{`)
 replace(mobile,'used:ctx.state.files.size','used:rows.size')
 use(reader,"import {privateItem,imported} from './contexto.mjs'")
 replace(reader,'const current=await get(head)',`const first=await index.snapshot(head)
  if(!first.files.has(id)&&!view){
    const saved=await privateItem(env,id)
    if(!saved||saved.item.rev.slice(0,40)!==version)fail('NOT_AVAILABLE')
    return {item:saved.item,project:await visible(repo,head,env.PROJECT),view,version,head:head.hash,changed:false,privateBody:saved.body}
  }
  const current=await get(head)`)
 replace(reader,'if(!citation.view)record.sections=await sections(env,record.item,locale.lang)',`if(!citation.view)record.sections=record.privateBody?[{title:'Contexto privado',text:record.privateBody}]:await sections(env,record.item,locale.lang)`)
 replace(reader,'const depth=1000','const depth=10000')
 replace(store,'ref:head.hash,limit:1000','ref:head.hash,limit:10000')
 const pkg=JSON.parse(get('package.json'))
 if(pkg.version!=='0.11.0')throw Error('Se requiere Folio Cloudflare 0.11.0')
 changed.set('package.json',JSON.stringify({...pkg,version:'0.12.0'},null,2)+'\n')
 return changed
}
export const tables=[
 {table:'folio_context',columns:['project','note','observed','record','digest','body'],primary:['project','note']},
 {table:'folio_changes',columns:['project','proposal','target','revision','value','expires'],primary:['project','proposal']}
]
