// Only the original writer receives a reconciliation hint. Never return
// context records, text, URLs, chat identities or reusable file hashes.
async function pendingMedia(env,access){
  const now=Date.now(), from=new Date(now-86400000).toISOString()
  const {results}=await env.DB.prepare(
    'SELECT record,observed FROM folio_context WHERE project=? AND observed>=? ORDER BY observed DESC,note LIMIT 301'
  ).bind(access.project,from).all()
  const cutoff=results[300]?.observed
  const batches=new Map()
  let next=null
  for(const {record,observed} of results){
    const ts=Date.parse(observed)/1000
    if(observed===cutoff||!Number.isSafeInteger(ts)||ts*1000>now)continue
    const item=JSON.parse(record), origin=item.origen
    if(item.entidad!=='whatsapp-personal'||item.status!=='context'||origin.tipo!=='whatsapp'||origin.observado!==observed)continue
    const data=Object.fromEntries(item.datos.map(d=>[d.campo,d.valor]))
    const kind=String(data.tipo).split('/')[0]
    if(!['image','video'].includes(kind))continue
    const key=ts+'-'+kind
    if(!batches.has(key))batches.set(key,{rows:[],proofs:new Set()})
    const {rows,proofs}=batches.get(key)
    const own=data.ambito==='propio'&&kind==='image'
    const group=data.ambito==='grupo'&&data.direccion==='entrante'
    if(item.actor==='process:'+access.actor && (own||group) && data.evento==='mensaje' &&
       /^[0-9a-f]{16}$/.test(data.chat)&&/^wa-[0-9a-f]{32}$/.test(origin.clave)){
      rows.push({key:origin.clave.slice(3),chat:data.chat,ts,kind,own})
    }
    const sha=String(data['sha-256']||'').replace(':','')
    if(origin.referencia?.startsWith('ref:archivo:')&&/^[0-9a-f]{64}$/.test(sha)&&origin.clave==='wa-'+sha.slice(0,32))
      proofs.add(sha)
  }
  const dueBatches=[]
  for(const {rows,proofs} of batches.values()){
    if(!rows.length||rows.length===proofs.size)continue
    const due=rows[0].ts*1000+600000
    if(due>now){next=Math.min(next??due,due);continue}
    dueBatches.push({rows,proofs})
  }
  // The time/row window above concerns new delivery attempts only.
  return {version:4,pending:dueBatches.flatMap(b=>b.rows).reverse(),next}
}

export const receiptTool={
  name:'folio_media_receipts',
  description:'Comprueba respaldos de entregas pendientes de Ladybird en este proyecto.',
  annotations:{readOnlyHint:true},
  inputSchema:{type:'object',additionalProperties:false,required:['checks'],properties:{
    checks:{type:'array',maxItems:300,items:{type:'object',additionalProperties:false,
      required:['key','sha'],properties:{key:{type:'string',pattern:'^[0-9a-f]{32}$'},
        sha:{type:'string',pattern:'^[0-9a-f]{64}$'}}}}
  }}
}

// Compare only the requested fingerprints. The indexed prefix is a locator,
// never the identity. A miss must be established against the entire project.
export async function mediaReceipts({env,access,grant,input}){
  const checks=input?.checks
  if(!grant.write||grant.dot||!Array.isArray(checks)||checks.length>300||
     Object.keys(input).length!==1||checks.some(c=>!c||Object.keys(c).length!==2||
       typeof c.key!=='string'||!/^[0-9a-f]{32}$/.test(c.key)||
       typeof c.sha!=='string'||!/^[0-9a-f]{64}$/.test(c.sha)))throw Error('Invalid receipt request')
  const current=await pendingMedia(env,access)
  if(!checks.length)return current
  const eligible=new Map(current.pending.map(v=>[v.key,v.kind]))
  const keys=new Set(checks.filter(c=>eligible.has(c.key)).map(c=>'wa-'+c.sha.slice(0,32)))
  const verified=new Set()
  if(keys.size){
    const {results}=await env.DB.prepare(
      `SELECT record FROM folio_context WHERE project=? AND json_extract(record,'$.origen.clave')
       IN (SELECT value FROM json_each(?))`
    ).bind(access.project,JSON.stringify([...keys])).all()
    for(const {record} of results){
      const item=JSON.parse(record),origin=item.origen
      if(item.proyecto!==access.project||item.entidad!=='whatsapp-personal'||item.status!=='context'||
         origin?.tipo!=='whatsapp'||!/^ref:archivo:[a-zA-Z0-9_-]+$/.test(origin.referencia))continue
      const data=Object.fromEntries(item.datos.map(d=>[d.campo,d.valor]))
      const sha=String(data['sha-256']||'').replace(':','')
      if(/^[0-9a-f]{64}$/.test(sha)&&origin.clave==='wa-'+sha.slice(0,32))
        verified.add(String(data.tipo).split('/')[0]+':'+sha)
    }
  }
  // null means this delivery left the eligible set during the round trip.
  return {version:4,found:checks.map(c=>eligible.has(c.key)?
    verified.has(eligible.get(c.key)+':'+c.sha):null)}
}
