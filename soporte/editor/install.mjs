import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve,dirname,join} from 'node:path'
import assert from 'node:assert/strict'
const config=resolve(process.argv[2]),op=process.argv[3]||'install'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const f=JSON.parse(readFileSync(config,'utf8')),ns=f.vars.ARTIFACTS_NAMESPACE
assert(ns===f.name&&/^[a-z0-9-]{3,45}$/.test(ns)&&f.vars.REPO==='folio'&&f.account_id===f.vars.ARTIFACTS_ACCOUNT_ID)
const name=ns+'-web',origin=f.vars.ORIGIN
assert(new URL(origin).origin===origin&&origin.startsWith('https://'+ns+'.')&&origin.endsWith('.workers.dev'))
const ORIGIN=origin.replace('://'+ns+'.','://'+name+'.'),file='wrangler.local.json'
const wr=(...args)=>execFileSync(process.execPath,[join(dirname(config),'node_modules/wrangler/bin/wrangler.js'),...args],{encoding:'utf8',stdio:'pipe',env:{...process.env,CLOUDFLARE_ACCOUNT_ID:f.account_id,WRANGLER_SEND_METRICS:'false',WRANGLER_HIDE_BANNER:'true',CI:'true'}})
const c={name,account_id:f.account_id,compatibility_date:'2026-12-08',compatibility_flags:['nodejs_compat','global_fetch_strictly_public'],workers_dev:true,preview_urls:false,main:'gate.mjs'}
if(existsSync(file)){
 const old=JSON.parse(readFileSync(file,'utf8'))
 assert(old.account_id===c.account_id&&old.name===c.name,'Configuración de otra instalación')
}else{
 try{wr('deployments','list','--name',name,'--json');throw Error('Nombre ocupado')}catch(e){if(!/code:\s*10007\b/.test(String(e.stdout)+String(e.stderr)))throw e}
}
const deploy=()=>{
 writeFileSync(file,JSON.stringify(c,null,2),{mode:0o600})
 wr('deploy','--config',file)
}
if(op==='gate'){
 if(!existsSync(file)||JSON.parse(readFileSync(file)).main==='gate.mjs')deploy()
 console.log('Proteger en Access',new URL(ORIGIN).host,'y',new URL(origin).host+'/f')
}else{
 assert(op==='install'&&existsSync(file)&&f.vars.READER_MODE==='enabled'&&f.vars.READER_EDITOR,'Falta el lector privado')
 let ISSUER,AUD
 for(const path of ['/','/api/pages','/api/save','/app.js']){
  const r=await fetch(ORIGIN+path,{method:path==='/api/save'?'POST':'GET',redirect:'manual'})
  assert.equal(r.status,302,'Access no protege '+path)
  const url=new URL(r.headers.get('location'))
  ISSUER??=url.origin
  AUD??=url.searchParams.get('kid')
  assert(url.protocol==='https:'&&url.hostname.endsWith('.cloudflareaccess.com')&&url.origin===ISSUER&&AUD&&url.searchParams.get('kid')===AUD)
 }
 const python=process.platform==='win32'?'python':'python3'
 execFileSync(python,['-X','utf8','-IB','build.py',dirname(config)],{stdio:'inherit'})
 Object.assign(c,{main:'worker.mjs',durable_objects:{bindings:[{name:'LIVE',class_name:'FolioLive'}]},migrations:[{tag:'live-v1',new_sqlite_classes:['FolioLive']}],vars:{ORIGIN,ISSUER,AUD,SCOPE:f.vars.READER_SCOPE,OWNER:f.vars.READER_OWNER,REPO:f.vars.REPO},artifacts:[{binding:'NOTEBOOK',namespace:ns,remote:false}],assets:{directory:'build/web',binding:'STATIC',run_worker_first:true}})
 deploy()
 console.log('Editor web privado',ORIGIN+'/?lang=es')
}