// Ejecutar desde el directorio oficial folio-cloudflare-0.11.0 ya instalado.
import {readFileSync, mkdirSync, existsSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const load=path=>import(pathToFileURL(resolve(path)))
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8').replaceAll('\r\n','\n')
import {adapt,tables} from '../contexto/adaptar.mjs'
const version=JSON.parse(readFileSync('package.json')).version
assert(['0.11.0','0.12.0'].includes(version))
const {cloud,config,sql}=await load('scripts/cli.mjs')
const {entries,inspectExtension,compile,plain}=await load('scripts/extensions.mjs')
const manifest=JSON.parse(read('extension.json'))
const folder=resolve('.local/extensions',manifest.id)
const [origin,bridge,dot]=process.argv.slice(2)
assert(origin&&new URL(origin).origin===origin&&origin.startsWith('https://'))
const clients=dot?[bridge,dot]:[bridge]
assert(process.argv.length===3+clients.length)
assert(clients.every(id=>/^[a-f0-9]{32}$/.test(id))&&bridge!==dot)
const previous=entries()
assert(!existsSync('.local')||!((await import('node:fs')).lstatSync('.local').isSymbolicLink()))
cloud()
const {PROJECT,WRITES}=config().vars
assert.equal(WRITES,'true')

const rows=sql('SELECT id,project,destination,can_write FROM connections')
const approved=(id,destinations)=>rows.some(r=>r.id===id&&r.project===PROJECT&&destinations.includes(r.destination)&&r.can_write===1)
assert(approved(bridge,[origin])&&(!dot||approved(dot,['https://chatgpt.com','https://platform.openai.com'])),'Verifica los destinos, proyecto y permisos')
const permits=clients.map(id=>createHash('sha256').update(PROJECT+'|'+id).digest('hex'))
const source=read('main.mjs').replace('const permits = []','const permits = '+JSON.stringify(permits))
assert(!existsSync('.local/extensions')||!((await import('node:fs')).lstatSync('.local/extensions').isSymbolicLink()))
const sha=v=>createHash('sha256').update(v).digest('hex')
assert.equal(manifest.id,'pioneros-textos')
const updating=existsSync(folder)
const norm=v=>v.replaceAll('\r\n','\n')
if(updating){
  const ext=inspectExtension(manifest.id)
  assert(previous.length===1&&previous[0].id===manifest.id&&previous[0].digest===ext.digest,'Verifica la extensión registrada')
  const old=norm(ext.data['main.mjs'])
  const line=old.match(/^const permits = (\[[^\n]*\])$/m)
  assert(line,'Complemento no reconocido')
  const granted=JSON.parse(line[1])
  assert(granted.length>=1&&granted.length<=permits.length&&granted.every((p,i)=>p===permits[i]),'Conserva ambas conexiones aprobadas y su orden')
  const template=old.replace(line[0],'const permits = []')
  assert(template===read('main.mjs')||sha(template)==='af2a451cced8cd9951553b44ea607527596ba92b501191629e5c4bf6de34134b'||sha(template)==='97fcc1ffede37af6aa6093a918f7c26bb9d3c652a94ad2c6d12e8c576cfb340b','No reemplazar una extensión personalizada')
  assert.deepEqual({...ext.spec,version:manifest.version},ext.spec.version==='1.2.0'?manifest:{...manifest,tables:manifest.tables.slice(0,1)})
  assert(norm(ext.data['check.mjs'])===read('check.mjs'),'Revisar las pruebas privadas existentes')
  assert.deepEqual(sql('PRAGMA table_info(pioneros_textos)').map(r=>[r.name,r.pk]),[['proyecto',1],['ficha',2],['huella',0],['contenido',0]])
}else{
  assert(!previous.length,'No reemplazar otras extensiones')
  assert.equal(sql("SELECT name FROM sqlite_master WHERE name='pioneros_textos'").length,0,'Revisar la tabla existente')
}
const changes=new Map()
const required={
 'scripts/recovery.mjs':['4c9d22a8f2e06213fd9334f1d685d317fe37bd27eb71931d42eced3ffc535029'],
 'src/store.mjs':['507597f5d6dfe986b3280191169cb85dbd278f97bd564dfd14f20884e86e4299','668e8811adab842a727242bb8a79be2164cf3de190189ed8a27dc8222a984238'],
 'src/catalog.mjs':['3f976c9da553a0427b0b05bdae9bd8c3d0706c6c744c8e9f2051327d8bd89155','0e6f9c155e139845bf2c8bb824d2b46439462526a3da01273d15ae9139a3591b'],
 'src/mobile.mjs':['20582bc5b9370f4bb8e9bb96288b5cf3cfb23430b73db7dac32b24bd775c5f87'],
 'src/mobile-model.mjs':['6e845d28181077d90dc95eddd26e6f4805765118b3c5a6b8efd26b479438b856'],
 'src/reader.mjs':['84b5d496d67487f4ffeb5692f638a4f21707440286c0ba017a47c0cd49ba6626'],
 'src/protocol.mjs':['10b7f6048d8b058ffdf0d355f5dde610bc374f67c24ce5d616a213cb9cfe1927'],
 'package.json':['fe4837f88b41f0b731169a4b89c7197d3154d2793e1eee03df9622d0661461c3']
}
const local=path=>norm(plain(resolve(path)).toString())
if(version==='0.11.0'){
  for(const [path,hashes] of Object.entries(required))assert(hashes.includes(sha(local(path))),'Revisar '+path)
  for(const [path,body] of adapt(local)){
    assert(required[path]||!existsSync(path),'Ya existe '+path)
    changes.set(resolve(path),body)
  }
}else{
  assert(updating&&inspectExtension(manifest.id).spec.version==='1.2.0')
  assert(local('src/cambios.mjs')===read('../contexto/cambios.mjs'))
  const current=local('src/contexto.mjs'),store=local('src/store.mjs')
  if(sha(current)==='2cd2d7ceff12e1af6e614780dedcfaf34838d7c815fdd5705ede2d8076fa6713'){
    assert(sha(store)==='e570c249ae6f8b2d68fd70e5e1c9d70c31b0cad19f98bed35737c8fe98e6a2fb','Revisar src/store.mjs')
    changes.set(resolve('src/contexto.mjs'),read('../contexto/contexto.mjs'))
    changes.set(resolve('src/store.mjs'),store.replace('porMensajeEnGit:false','porMensajeEnGit:false,busquedaContenido:true').replace('q nombre o nombre + audio','q con palabras del mensaje o la transcripción, nombre o nombre + audio. Combina términos sin tildes en cualquier orden'))
  }else assert(current===read('../contexto/contexto.mjs')&&store.includes('busquedaContenido:true'))
}
const editor=local('scripts/editor.mjs')
const launcher=resolve('scripts/editor-contexto.mjs')
const loader=read('../contexto/editor-contexto.mjs')
if(!editor.includes("register('./editor-contexto.mjs'")){
  assert.equal(sha(editor),'2a45bbef2621dd7fd5607892832d941c7324b643762cb6e3160dfc5a6885402e')
  assert(!existsSync(launcher),'Revisar el editor existente')
  changes.set(launcher,loader)
  changes.set(resolve('scripts/editor.mjs'),editor.replace("await import('../cuaderno/server.js')",
    "import {register} from 'node:module'\nregister('./editor-contexto.mjs',import.meta.url)\nawait import('../cuaderno/server.js')"))
}else assert(local(launcher)===loader)
const data={'main.mjs':source,'extension.json':read('extension.json'),'check.mjs':read('check.mjs')}
await compile([{id:manifest.id,spec:manifest,data}])
if(!updating)mkdirSync(folder,{recursive:true,mode:0o700})
for(const [name,body] of Object.entries(data)){
  const file=join(folder,name)
  if(!updating||plain(file).toString()!==body)changes.set(file,body)
}
const {renameSync,unlinkSync,rmdirSync}=await import('node:fs')
const saved=new Map()
function replace(file,body){
  const tmp=file+'.pioneros-'+process.pid
  writeFileSync(tmp,body,{flag:'wx',mode:0o600})
  renameSync(tmp,file)
}
try{
  for(const [file,body] of changes){
    saved.set(file,existsSync(file)?plain(file):null)
    replace(file,body)
  }
  const ext=inspectExtension(manifest.id)
  await compile([ext])
  if(!updating)sql(read('schema.sql'))
  for(const statement of read('../contexto/contexto.sql').split(';').filter(x=>x.trim()))sql(statement.trim())
  for(const {table,columns} of tables)assert.deepEqual(sql('PRAGMA table_info('+table+')').map(r=>r.name),columns)
  console.log('Pioneros 1.2.0 · Folio 0.12.0 · contexto privado sin commits',dot?'con Dot':'pendiente de Dot')
  console.log('Huella para el registro local',ext.digest)
}catch(error){
  for(const [file,body] of saved)if(body)replace(file,body);else if(existsSync(file))unlinkSync(file)
  if(!updating)rmdirSync(folder)
  throw error
}
