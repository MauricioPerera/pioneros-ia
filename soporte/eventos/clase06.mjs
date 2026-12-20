// Class 06 only. Stage a new build of the existing Pioneros MCP, never the official Worker.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,cpSync,mkdirSync,mkdtempSync,existsSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'

const here=dirname(fileURLToPath(import.meta.url))
const read=p=>readFileSync(p,'utf8').replaceAll('\r','')
const digest=s=>createHash('sha256').update(s).digest('hex')
const [mode,source,origin]=process.argv.slice(2)
assert(['compilar','verificar','preparar','activar'].includes(mode)&&source,
  'Usá compilar RUTA_FOLIO o verificar|preparar|activar RUTA_FOLIO https://DOMINIO_LADYBIRD')
const root=resolve(source)
assert.equal(JSON.parse(read(join(root,'package.json'))).version,'0.11.0')
const scratch=join(here,'.wrangler')
mkdirSync(scratch,{recursive:true})
const stage=mkdtempSync(join(scratch,'clase06-'))
for(const file of ['worker.mjs','changes.mjs','pages.mjs','gastos.mjs'])
  cpSync(join(here,file),join(stage,file))
for(const file of ['LICENSE','core','src'])
  cpSync(join(root,file),join(stage,'.official',file),{recursive:true})
const src=join(stage,'.official','src')
const put=(path,text)=>writeFileSync(path,text,{mode:0o600})
function patch(path,from,to){
  const original=read(path)
  assert.equal(original.split(from).length,2,'Versión incompatible de '+path)
  put(path,original.replace(from,()=>to))
}
const worker=join(stage,'worker.mjs')
const store=join(src,'store.mjs')
const auth=join(src,'auth.mjs')
const protocol=join(src,'protocol.mjs')
assert.equal(digest(read(store)),'507597f5d6dfe986b3280191169cb85dbd278f97bd564dfd14f20884e86e4299')
assert.equal(digest(read(protocol)),'10b7f6048d8b058ffdf0d355f5dde610bc374f67c24ce5d616a213cb9cfe1927')
put(join(src,'contexto.mjs'),read(join(here,'../contexto/contexto.mjs')))
const modulePath=join(src,'textos.mjs')
put(modulePath,read(join(here,'../textos/main.mjs')))
patch(modulePath,"import {Buffer,closed,contributionPath,fail,hash} from 'folio:extension'",
  "import {Buffer} from 'node:buffer'\nimport {closed,contributionPath} from '../core/web/contributions.js'\nimport {fail,hash} from './common.mjs'")
put(join(src,'installed.mjs'),read(join(here,'roles06.mjs')))
put(join(src,'recibos.mjs'),read(join(here,'recibos.mjs')))
// Require the full approved OAuth identity, not just the short audit label.
patch(auth,'return handle(request,bindings,{project:env.PROJECT,write,suggest,grants:grants(env,props.id,write),',
  `const roles=grants(env,props.id,write)
    if(roles.length!==1)return unauthorized()
    return handle(request,bindings,{project:env.PROJECT,write,suggest,grants:roles,`)
patch(auth,"return url.protocol==='https:'&&env.CLIENT_ORIGINS",`if(url.origin===env.LB_ORIGIN)return uri===env.LB_ORIGIN+'/pioneros/folio'
    return url.protocol==='https:'&&env.CLIENT_ORIGINS`)
patch(worker,'readBounded(req,16384)','readBounded(req,262144)')
patch(worker,'if(req.method!==\'POST\'||!access.write)',"if(!access.grants[0].grant.dot||req.method!=='POST'||!access.write)")
patch(protocol,'return [...base,...extra.map(x=>x.tool)].map(t=>{',`return [...base,...extra.map(x=>x.tool)].filter(t=>access.grants[0].grant.dot
    ||['folio_contract','folio_propose_text','folio_read_text','folio_media_receipts'].includes(t.name)).map(t=>{`)
put(store,"import {ingest,consult} from './contexto.mjs'\n"+read(store))
patch(store,'const state=await index.snapshot(head)',`const state=await index.snapshot(head)
    // Only the connector's D1 holds private context. Never fall through to Git for WhatsApp.
    const memory={...env,ESTADO:env.DB,READER_MODE:'off'}
    if(write&&(input.aporte.entidad==='whatsapp-personal'||name==='folio_propose_text'||input.aporte.origen?.tipo==='whatsapp')){
      const saved=await ingest(memory,access,input,args,name,index,state)
      if(!saved)fail('OUT_OF_SCOPE')
      return saved
    }
    if(name==='folio_search'||name==='folio_read_text'){
      const found=await consult(memory,access,name,input,index,state)
      if(found){
        const {mod,grant}=access.grants[0]
        if(name==='folio_search'&&grant.dot&&mod.enrich)
          return await mod.enrich({env,access,grant,name,input,result:found,index,state})
        return found
      }
      if(name==='folio_read_text')fail('NOT_AVAILABLE')
    }`)
const schema=['../contexto/contexto.sql','../textos/schema.sql'].map(f=>read(join(here,f))).join('\n')
put(join(stage,'contexto.sql'),schema)
const config=JSON.parse(read(join(root,mode==='compilar'?'wrangler.json':'wrangler.local.json')))
const wr=(...args)=>execFileSync(process.execPath,[join(here,'node_modules/wrangler/bin/wrangler.js'),...args],
  {cwd:stage,encoding:'utf8',stdio:['ignore','pipe','inherit'],env:{...process.env,CI:'true',WRANGLER_SEND_METRICS:'false',
    ...(config.account_id?{CLOUDFLARE_ACCOUNT_ID:config.account_id}:{})}})
const runtime=mode==='compilar'?{...config,main:'worker.mjs'}:JSON.parse(read(join(dirname(root),'pioneros/soporte/eventos/wrangler.local.json')))
const file='wrangler.json'
put(join(stage,file),JSON.stringify(runtime))
wr('deploy','--config',file,'--dry-run','--outdir','out')
console.log('Compilación del MCP de clase 06 correcta')
if(mode==='compilar')process.exit(0)
const vars=runtime.vars
assert(new URL(origin).origin===origin&&/^https:\/\/[a-z0-9.-]+\.[a-z]{2,63}$/.test(origin))
assert(config.account_id&&config.account_id===runtime.account_id&&runtime.name===config.name+'-dot')
assert(runtime.main==='worker.mjs'&&vars.NS===config.name&&vars.FOLIO===config.vars.ORIGIN)
assert(vars.ORIGIN===vars.FOLIO.replace('://'+config.name+'.','://'+runtime.name+'.')&&vars.ORIGIN!==vars.FOLIO)
assert(vars.PROJECT===config.vars.PROJECT&&vars.WRITES==='true'&&vars.REPO===config.vars.REPO)
assert(![vars.ORIGIN,vars.FOLIO,vars.WEB,...vars.CLIENT_ORIGINS.split(',')].includes(origin))
const binding=k=>runtime.d1_databases.find(d=>d.binding===k)
assert(binding('DB').database_name===runtime.name+'-db'&&binding('DB').database_id!==binding('ESTADO').database_id)
assert(binding('ESTADO').database_id===config.d1_databases.find(d=>d.binding==='ESTADO').database_id)
const query=(db,sql)=>JSON.parse(wr('d1','execute',db,'--remote','--json','--config',file,'--command',sql))[0].results
const owners=query('DB','SELECT owner FROM pages_owner WHERE slot=1')
const active=query('DB','SELECT grant_id FROM receiver WHERE slot=1 AND expires>unixepoch()')
const connections=query('ESTADO','SELECT id,destination,project,can_write FROM connections')
const dot=connections.find(r=>r.id===owners[0]?.owner)
const bridge=connections.find(r=>r.destination===origin)
assert(owners.length===1&&dot?.destination==='https://chatgpt.com','Revisá la única conexión de Mi Folio')
assert(active.length===1&&active[0].grant_id===dot.id,'Verificá la escucha de la clase 05')
assert(connections.length===(bridge?2:1),'Hay otras autorizaciones. No crear duplicados')
assert(connections.every(r=>r.project===vars.PROJECT&&r.can_write===1&&/^[a-f0-9]{32}$/.test(r.id)))
const pin=join(dirname(root),'pioneros/soporte/eventos/.clase06.local.json')
const expected={name:runtime.name,origin,project:vars.PROJECT,account:config.account_id}
if(existsSync(pin))assert.deepEqual(JSON.parse(read(pin)),expected,'El destino del puente cambió')
if(mode==='verificar'){
  console.log('Mi Folio y escucha verificados.',bridge?'Permiso del puente presente.':'Puente pendiente de alta.')
  process.exit(0)
}
assert(mode==='activar'?!!bridge:!bridge,bridge?'Ya existe autorización. Usá activar':'Falta autorizar Ladybird')
if(!existsSync(pin))writeFileSync(pin,JSON.stringify(expected),{flag:'wx',mode:0o600})
Object.assign(vars,{LB_ORIGIN:origin,DOT_GRANT:digest(vars.PROJECT+'|'+dot.id),
  BRIDGE_GRANT:bridge?digest(vars.PROJECT+'|'+bridge.id):''})
put(join(stage,file),JSON.stringify(runtime))
wr('d1','execute','DB','--remote','--config',file,'--file','contexto.sql','--yes')
wr('deploy','--config',file)
console.log(mode==='activar'?'Conector desplegado. Verificá ambos clientes.':'Origen habilitado para iniciar OAuth.',vars.ORIGIN)
