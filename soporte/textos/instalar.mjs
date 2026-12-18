// Ejecutar desde el directorio oficial folio-cloudflare-0.11.0 ya instalado.
import {readFileSync, mkdirSync, existsSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const load=path=>import(pathToFileURL(resolve(path)))
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8').replaceAll('\r\n','\n')
assert.equal(JSON.parse(readFileSync('package.json')).version,'0.11.0')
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
  assert(template===read('main.mjs')||sha(template)==='7d00e98f777d48f5cb354c38dc364ed078f8ad02200db398862cc331cd378ff9','No reemplazar una extensión personalizada')
  assert.deepEqual({...ext.spec,version:manifest.version},manifest)
  assert(norm(ext.data['check.mjs'])===read('check.mjs'),'Revisar las pruebas privadas existentes')
  assert.deepEqual(sql('PRAGMA table_info(pioneros_textos)').map(r=>[r.name,r.pk]),[['proyecto',1],['ficha',2],['huella',0],['contenido',0]])
}else{
  assert(!previous.length,'No reemplazar otras extensiones')
  assert.equal(sql("SELECT name FROM sqlite_master WHERE name='pioneros_textos'").length,0,'Revisar la tabla existente')
}
const patches=[
 ['src/store.mjs','507597f5d6dfe986b3280191169cb85dbd278f97bd564dfd14f20884e86e4299','if(custom)return custom.mod.read(','if(custom)return await custom.mod.read('],
 ['src/catalog.mjs','3f976c9da553a0427b0b05bdae9bd8c3d0706c6c744c8e9f2051327d8bd89155','capacity={files:512,entries:2500}','capacity={files:8192,entries:10000}']
]
const changes=new Map()
for(const [path,expected,before,after] of patches){
  const file=resolve(path),body=norm(plain(file).toString())
  assert.equal(sha(body.replace(after,before)),expected,'Versión inesperada de '+path)
  if(body.includes(before))changes.set(file,body.replace(before,after))
}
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
  console.log('Pioneros 1.1.0 · 8192 fichas · búsqueda por contacto',dot?'con Dot':'pendiente de Dot')
  console.log('Huella para el registro local',ext.digest)
}catch(error){
  for(const [file,body] of saved)if(body)replace(file,body);else if(existsSync(file))unlinkSync(file)
  if(!updating)rmdirSync(folder)
  throw error
}
