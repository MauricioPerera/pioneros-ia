import {cpSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {resolve,dirname} from 'node:path'
import assert from 'node:assert/strict'
const [file,action='install',id]=process.argv.slice(2)
const root=dirname(resolve(file))
const config=JSON.parse(readFileSync(resolve(file),'utf8').replace(/^\uFEFF/,''))
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const {ARTIFACTS_NAMESPACE:ns,REPO:repo,ORIGIN:origin}=config.vars
assert(/^[a-z0-9-]{3,45}$/.test(ns)&&ns===config.name&&repo==='folio'&&/^[a-f0-9]{32}$/.test(config.account_id))
assert(new URL(origin).origin===origin&&origin.startsWith('https://'+ns+'.')&&new URL(origin).hostname.endsWith('.workers.dev'))
const name=ns+'-dot',fileName='wrangler.local.json',db=name+'-db'
const env={...process.env,CLOUDFLARE_ACCOUNT_ID:config.account_id,WRANGLER_HIDE_BANNER:'true',WRANGLER_SEND_METRICS:'false',CI:'true',NO_COLOR:'1'}
function wr(...args){
 return execFileSync(process.execPath,['node_modules/wrangler/bin/wrangler.js',...args],{env,encoding:'utf8',stdio:['ignore','pipe','inherit']})
}
const sql=command=>JSON.parse(wr('d1','execute',db,'--remote','--json','--command',command))[0].results
if(action==='enable'){
 assert(/^[a-f0-9]{32}$/.test(id))
 const state=config.d1_databases.find(d=>d.binding==='ESTADO')
 const rows=JSON.parse(wr('d1','execute',state.database_name,'--remote','--json','--command','SELECT id,project,can_write,destination FROM connections'))[0].results
 assert(rows.length===1&&rows[0].id===id&&rows[0].can_write===1&&rows[0].project===config.vars.PROJECT&&rows[0].destination==='https://chatgpt.com','Se requiere una única conexión aprobada de ChatGPT')
 assert(!sql("SELECT owner FROM pages_owner WHERE owner!='"+id+"'").length,'Desconectá primero el cliente anterior')
 sql("INSERT OR IGNORE INTO pages_owner(slot,owner) VALUES(1,'"+id+"')")
 console.log('Páginas y avisos habilitados para el único cliente de Folio')
}else if(action==='status'){
 console.log(wr('queues','subscription','list',name))
 console.table(sql('SELECT created,expires,expires>unixepoch() AS active FROM receiver'))
 console.table(sql("SELECT json_extract(body,'$.after') AS revision,created,sent,status,attempts FROM inbox ORDER BY created DESC LIMIT 10"))
}else{
 assert(action==='install')
 const web=JSON.parse(readFileSync('../editor/wrangler.local.json'))
 assert(web.account_id===config.account_id&&web.artifacts?.[0].namespace===ns&&web.vars.ORIGIN===origin.replace('://'+ns+'.','://'+ns+'-web.'))
 assert(JSON.parse(readFileSync(resolve(root,'package.json'))).version==='0.11.0')
 assert(!existsSync('.official')||existsSync('.official/src/auth.mjs'),'Usá una carpeta limpia para el conector unificado')
 for(const path of ['LICENSE','src','core'])cpSync(resolve(root,path),resolve('.official',path),{recursive:true})
 let cfg
 if(existsSync(fileName)){
  cfg=JSON.parse(readFileSync(fileName))
  assert(cfg.account_id===config.account_id&&cfg.name===name&&cfg.vars.NS===ns)
 }else{
  let dbid=JSON.parse(wr('d1','list','--json')).find(x=>x.name===db)?.uuid
  if(!dbid)dbid=wr('d1','create',db).match(/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}/i)?.[0]
  assert(dbid)
  let kv=JSON.parse(wr('kv','namespace','list')).find(x=>x.title===name+'-oauth')?.id
  if(!kv)kv=wr('kv','namespace','create',name+'-oauth').match(/\b[a-f0-9]{32}\b/)?.[0]
  assert(kv)
  cfg={name,main:'worker.mjs',account_id:config.account_id,workers_dev:true,preview_urls:false,
    compatibility_date:'2026-06-01',compatibility_flags:['nodejs_compat'],vars:{NS:ns,REPO:repo},
    d1_databases:[{binding:'DB',database_name:db,database_id:dbid}],
    kv_namespaces:[{binding:'OAUTH_KV',id:kv}],
    queues:{consumers:[{queue:name,max_batch_size:5,max_batch_timeout:2,max_retries:10}]},
    triggers:{crons:['*/5 * * * *']}}
  writeFileSync(fileName,JSON.stringify(cfg,null,2),{mode:0o600})
 }
 const queues=wr('queues','list')
 if(!queues.split(/[^a-z0-9-]+/).includes(name))wr('queues','create',name)
 const subs=wr('queues','subscription','list',name)
 if(!subs.includes(name+'-push'))wr('queues','subscription','create',name,'--source','artifacts.repo','--source-namespace',ns,'--source-repo-name',repo,'--events','pushed','--name',name+'-push')
 else assert(subs.includes(ns+'/'+repo)&&subs.includes('pushed'))
 wr('d1','execute',db,'--remote','--file','schema.sql','--yes')
 cfg.artifacts=[{binding:'NOTEBOOK',namespace:ns,remote:false}]
 assert(web.name===ns+'-web'&&web.durable_objects?.bindings.some(b=>b.class_name==='FolioLive'))
 cfg.durable_objects={bindings:[{name:'LIVE',class_name:'FolioLive',script_name:web.name}]}
 cfg.rules=config.rules
 cfg.compatibility_date=config.compatibility_date
 cfg.compatibility_flags=config.compatibility_flags
 const state=config.d1_databases.find(d=>d.binding==='ESTADO')
 assert(state?.database_id&&state.database_name===ns+'-estado')
 cfg.d1_databases=[cfg.d1_databases.find(d=>d.binding==='DB'),state]
 cfg.vars={...config.vars,NS:ns,FOLIO:origin,WEB:web.vars.ORIGIN}
 cfg.vars.ORIGIN=origin.replace('://'+ns+'.','://'+name+'.')
 writeFileSync(fileName,JSON.stringify(cfg,null,2),{mode:0o600})
 console.log(wr('deploy','--config',fileName))
 console.log('MCP',origin.replace('://'+ns+'.','://'+name+'.')+'/mcp')
}
