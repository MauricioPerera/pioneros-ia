// Ejecutar desde el directorio oficial folio-cloudflare-0.11.0 ya instalado.
import {readFileSync, mkdirSync, existsSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const load=path=>import(pathToFileURL(resolve(path)))
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
assert.equal(JSON.parse(readFileSync('package.json')).version,'0.11.0')
const {cloud,config,sql}=await load('scripts/cli.mjs')
const {entries,inspectExtension,compile}=await load('scripts/extensions.mjs')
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
if(existsSync(folder)){
  const ext=inspectExtension(manifest.id)
  assert(dot&&previous.length===1&&previous[0].id===manifest.id&&previous[0].digest===ext.digest,'Verifica la extensión registrada')
  const file=join(folder,'main.mjs')
  const first=read('main.mjs').replace('const permits = []','const permits = '+JSON.stringify(permits.slice(0,1)))
  assert.equal(readFileSync(file,'utf8')===first,true,'No se reconoce la instalación de este puente')
  const {renameSync}=await import('node:fs')
  writeFileSync(file+'.new',source,{flag:'wx',mode:0o600})
  renameSync(file+'.new',file)
  console.log('Dot preparado. Revisar y registrar la nueva huella',inspectExtension(manifest.id).digest)
  process.exit(0)
}
assert(previous.length===0,'Ya hay extensiones privadas. No reemplazarlas.')
assert.equal(sql("SELECT name FROM sqlite_master WHERE name='pioneros_textos'").length,0,'La tabla ya existe. Revisar la instalación anterior.')
// Folio 0.11.0 debe mantener abierto el repositorio hasta terminar la lectura privada.
const storeFile=resolve('src/store.mjs')
const store=readFileSync(storeFile,'utf8')
const original='if(custom)return custom.mod.read('
const fixed='if(custom)return await custom.mod.read('
assert.equal(createHash('sha256').update(store).digest('hex'),'507597f5d6dfe986b3280191169cb85dbd278f97bd564dfd14f20884e86e4299','Revisar la versión de Folio antes de modificarla')
assert.equal(store.split(original).length,2)
const {renameSync:activate}=await import('node:fs')
writeFileSync(storeFile+'.pioneros',store.replace(original,fixed),{flag:'wx',mode:0o600})
activate(storeFile+'.pioneros',storeFile)
mkdirSync(folder,{recursive:true,mode:0o700})
for(const name of ['extension.json','main.mjs','check.mjs'])
  writeFileSync(join(folder,name),name==='main.mjs'?source:read(name),{flag:'wx',mode:0o600})
const ext=inspectExtension(manifest.id)
await compile([ext])
sql(read('schema.sql'))
console.log('Extensión preparada. Huella para el registro local',ext.digest)
