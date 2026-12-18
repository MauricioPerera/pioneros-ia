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
assert([bridge,dot].every(id=>/^[a-f0-9]{32}$/.test(id))&&bridge!==dot)
assert(!existsSync(folder)&&entries().length===0,'Ya hay extensiones privadas. No reemplazarlas.')
assert(!existsSync('.local')||!((await import('node:fs')).lstatSync('.local').isSymbolicLink()))
cloud()
const {PROJECT,WRITES}=config().vars
assert.equal(WRITES,'true')
assert.equal(sql("SELECT name FROM sqlite_master WHERE name='pioneros_textos'").length,0,'La tabla ya existe. Revisar la instalación anterior.')
const rows=sql('SELECT id,project,destination,can_write FROM connections')
const approved=(id,destinations)=>rows.some(r=>r.id===id&&r.project===PROJECT&&destinations.includes(r.destination)&&r.can_write===1)
assert(approved(bridge,[origin])&&approved(dot,['https://chatgpt.com','https://platform.openai.com']),'Verifica los destinos, proyecto y permisos')
const permits=[bridge,dot].map(id=>createHash('sha256').update(PROJECT+'|'+id).digest('hex'))
const source=read('main.mjs').replace('const permits = []','const permits = '+JSON.stringify(permits))
assert(!existsSync('.local/extensions')||!((await import('node:fs')).lstatSync('.local/extensions').isSymbolicLink()))
mkdirSync(folder,{recursive:true,mode:0o700})
for(const name of ['extension.json','main.mjs','check.mjs'])
  writeFileSync(join(folder,name),name==='main.mjs'?source:read(name),{flag:'wx',mode:0o600})
const ext=inspectExtension(manifest.id)
await compile([ext])
sql(read('schema.sql'))
console.log('Extensión preparada. Huella para el registro local',ext.digest)
