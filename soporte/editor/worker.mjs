export {FolioLive} from './live.mjs'
import {createRemoteJWKSet,jwtVerify} from 'jose'
let keys
import {sessions,describe,scan,snapshot,preview,maintain,fail,hash} from './build/notebook.js'
import {page,save,work,decision,committedIndex,changesSince} from './build/server.js'
import {catalog,editableDraft,comparisonData,reviewComparison,activity} from './build/contributions.js'
import {validId} from './build/web/okf.js'
import {start,load,versions,activityLog,light,commit} from './storage.mjs'
const privateHeaders={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN','Cross-Origin-Resource-Policy':'same-origin'}
const json=(x,status=200)=>Response.json(x,{status,headers:privateHeaders})
async function api(req,env,u){
 const route=u.pathname.slice(5),q=u.searchParams,post=req.method==='POST',id=q.get('id')
 if(post&&(req.headers.get('origin')!==env.ORIGIN||req.headers.get('content-type')!=='application/json'))fail(403,'Origen incorrecto.')
 if(!post&&req.method!=='GET')fail(405,'Método incorrecto.')
 if(!post&&route==='setup')return json({setup:[]})
 if(!post&&route==='assistant')return json({})
 if(post&&Number(req.headers.get('content-length')||0)>1048576)fail(413,'Adjuntá un enlace.')
 const data=post?await req.json():null
 if(post&&(data?.asset||data?.assets?.length))fail(413,'Usá enlaces a tus archivos.')
 const past=['history','version','project-changes'].includes(route)||data?.since||q.has('activity')||q.has('record')
 const repo=await env.NOTEBOOK.get(env.REPO)
 const s=await start(repo,past),head=s.head.hash,branch='main'
 if(!post&&(route==='history'||route==='version')){
  if(!validId(id))fail(400,'Página inválida.')
  return json(route==='history'?await versions(s,id):page(id,await versions(s,id,q.get('commit')||'invalid')))
 }
 await load(s)
 if(route==='project-changes'||data?.since){
  const since=q.get('since')||data?.since
  const prev=since&&since!=='week'?s.history.find(c=>c.hash===since):s.history.find(c=>c.time<Date.now()/1000-604800)||s.history.at(-1)
  if(!prev)fail(409,'Revisión no disponible.')
  await load(s,prev)
 }
 return sessions.run(s,async()=>{
  if(post){
   let result
   if(route==='save'){
    light(data.text)
    result=save(data)
   }else if(route==='comparison')result=reviewComparison(data)
   else if(route==='work')result=work(data)
   else if(route==='decision')result=decision(data)
   else if(route==='okf')result=maintain(data)
   else fail(400,'Operación local no disponible en la web.')
   let revision
   try{revision=await commit(s)}
   catch(error){
    if(error.code!=='STALE_BASE'||route!=='save')throw error
    // Una escritura en otra página pudo adelantar main. save vuelve a validar el hash de esta nota.
    const fresh=await start(repo,false)
    await load(fresh)
    return sessions.run(fresh,async()=>{
     const updated=save(data)
     await commit(fresh)
     return json(updated)
    })
   }
   if(revision){
    if('commit' in result)result.commit=revision
    if('head' in result)result.head=revision
   }
   return json(result)
  }
  if(route==='pages'){
   const {entries}=scan(),{notes,enabled,managed,warnings}=describe(entries)
   return json({pages:[...notes.keys()].map(k=>page(k,entries.get('notes/'+k+'.md'))),enabled,managed,warnings,branch,head,setup:[]})
  }
  if(route==='okf')return json(preview().summary)
  if(route==='project-changes')return json(changesSince(committedIndex(snapshot()),q.get('project'),q.get('since'),q.get('lang')||'es'))
  if(route==='contributions'){
   if(!q.has('latest')&&q.get('head')!==head)fail(409,'La revisión cambió. Actualizá el cuaderno.')
   const state=catalog(snapshot(),q.get('project')),details=item=>({...item,editable:editableDraft(state,item)})
   const single=q.get('record'),item=state.records.get(single||q.get('latest'))
   if((single||q.has('latest'))&&!item)fail(404,'No se encontró la ficha.')
   if(q.has('latest'))return json({head,branch,item:details(item)})
   if(single||q.has('activity')){
    await activityLog(s,single)
    return json(activity(state,head,{single:single||undefined,cursor:q.get('cursor')||undefined,limit:single?10:30,entidad:item?.entidad,history:!!single}))
   }
   return json({records:[...state.records.values()].map(details),invalid:state.invalid,comparison:comparisonData(state,head),script:'Folio'})
  }
  fail(404,'Ruta desconocida.')
 })
}
export default {async fetch(req,env,ctx){
 try{
  const u=new URL(req.url)
  if(u.origin!==env.ORIGIN||!req.headers.has('cf-access-jwt-assertion'))return json({error:'Acceso privado.'},403)
  keys??=createRemoteJWKSet(new URL('/cdn-cgi/access/certs',env.ISSUER))
  const who=await jwtVerify(req.headers.get('cf-access-jwt-assertion'),keys,{issuer:env.ISSUER,audience:env.AUD,algorithms:['RS256'],requiredClaims:['exp','email']}).then(x=>x.payload).catch(()=>null)
  if(!who?.email||hash(env.SCOPE+'\n'+who.email.trim().toLowerCase())!==env.OWNER)return json({error:'Acceso privado.'},403)
  if(u.pathname==='/api/live'){
   if(req.method!=='GET'||req.headers.get('Origin')!==env.ORIGIN||req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'Acceso privado.'},403)
   return env.LIVE.get(env.LIVE.idFromName('main')).fetch('https://internal/live',{headers:{Upgrade:'websocket','X-Expires':String(who.exp)}})
  }
  if(u.pathname.startsWith('/api/'))return await api(req,env,u)
  const res=await env.STATIC.fetch(req)
  const headers=new Headers(res.headers)
  for(const [key,val] of Object.entries(privateHeaders))headers.set(key,val)
  headers.set('Content-Security-Policy',"default-src 'self'; connect-src 'self' wss://"+u.host+"; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'")
  return new Response(res.body,{headers,status:res.status})
 }catch(e){
  if(e.code==='STALE_BASE')return json({error:'Cambió la revisión. Volvé a leer la página antes de guardar.'},409)
  if(e.status>=400&&e.status<500)return json({error:e.message},e.status)
  console.error('Error de aplicación',e.name,e.stack?.split('\n')[1]?.slice(-100))
  return json({error:'No se pudo completar la operación. Conservá tu texto y revisá el historial.'},500)
 }
}}