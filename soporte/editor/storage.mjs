import {Buffer} from 'node:buffer'
import {gitObject,pack,publish} from './build/src/git.mjs'
import {validPath} from './build/web/okf.js'
import {fail} from './build/notebook.js'
const source=/^notes\/fuentes\/(?:criterios|propuestas|sugerencias)-[a-f0-9]{64}\.json$/
const page=f=>f.startsWith('notes/')&&f.endsWith('.md')&&validPath(f.slice(6,-3))
export async function start(repo,history=false){
 const log=await repo.log({ref:'main',limit:history?100:1})
 const state={repo,head:log[0],history:log.map(c=>({...c,time:c.committedAt})),blobs:new Map(),trees:new Map()}
 return state
}
async function tree(s,hash){
 if(!hash)return []
 if(!s.trees.has(hash))s.trees.set(hash,s.repo.readTree(hash))
 const t=await s.trees.get(hash)
 if(!t)fail(503,'No se pudo leer el árbol del cuaderno.')
 return t
}
async function content(s,oid){
 if(!s.blobs.has(oid)){
  const blob=await s.repo.readBlob(oid)
  if(!blob||blob.size>2000000)fail(413,'Página superior al límite del editor.')
  s.blobs.set(oid,await blob.text())
 }
 return s.blobs.get(oid)
}
async function paths(s,commit){
 const ids=new Map()
 const walk=async(hash,folder,depth)=>{
  if(depth>17)return
  for(const e of await tree(s,hash)){
   const f=folder+'/'+e.name
   if(e.mode==='40000')await walk(e.hash,f,depth+1)
   if(e.mode==='100644'&&(page(f)||source.test(f)))ids.set(f,e.hash)
  }
 }
 const root=await tree(s,commit.treeHash)
 const n=root.find(e=>e.name==='notes'&&e.mode==='40000')
 if(n)await walk(n.hash,'notes',0)
 return ids
}
export async function load(s,commit=s.head){
 const ids=await paths(s,commit),entries=new Map()
 for(const [path,oid] of ids)entries.set(path,await content(s,oid))
 if(commit===s.head)Object.assign(s,{ids,entries})
 else s.past={hash:commit.hash,entries}
}
export async function versions(s,id,version){
 const path='notes/'+id+'.md'
 if(version){
  const c=s.history.find(c=>c.hash===version)
  if(!c)fail(404,'No se encontró la versión en el historial reciente.')
  const oid=(await paths(s,c)).get(path)
  if(!oid)fail(404,'No existía la página.')
  return content(s,oid)
 }
 let prior
 const rows=[]
 for(const c of [...s.history].reverse()){
  const oid=(await paths(s,c)).get(path)
  if(oid&&oid!==prior)rows.unshift([c.hash,String(c.time)])
  prior=oid
 }
 return rows.slice(0,50)
}
export async function activityLog(s,record){
 let prior=new Map(),lines=[]
 for(const c of [...s.history].reverse()){
  const ids=await paths(s,c)
  const changes=[c.hash+' '+c.time]
  for(const file of new Set([...ids.keys(),...prior.keys()])){
   if(!/^notes\/fuentes\/aporte-[a-f0-9]{64}\.md$/.test(file)||record&&file!=='notes/'+record+'.md')continue
   const a=prior.get(file),b=ids.get(file)
   if(a===b)continue
   if(a)await content(s,a)
   if(b)await content(s,b)
   const zero='0'.repeat(40)
   changes.push(':'+(a?'100644':'000000')+' '+(b?'100644':'000000')+' '+(a||zero)+' '+(b||zero)+' '+(!a?'A':!b?'D':'M')+'\t'+file)
  }
  prior=ids
  lines.unshift(...changes)
 }
 s.raw=lines.join('\n')
}
export function light(text){
 if(typeof text!=='string'||Buffer.byteLength(text)>262144||/[\0]|data\s*:[^,\n]{0,150};base64,|[A-Za-z0-9+/]{4096,}/i.test(text))fail(413,'Usá texto breve y enlaces HTTPS en lugar de datos incrustados. Máximo 256 KiB por página.')
}
export async function commit(s){
 if(!s.changes?.size)return
 const objects=new Map()
 function add(type,data){
  const obj=gitObject(type,data)
  objects.set(obj.hash,obj)
  return obj.hash
 }
 const root=new Map()
 for(const [path,text] of s.changes){
  if(!page(path)&&!source.test(path))fail(400,'Ruta fuera del cuaderno.')
  if(path.endsWith('.md')&&!path.endsWith('/index.md'))light(text)
  const parts=path.split('/'),file=parts.pop()
  let parent=root
  for(const key of parts){
   if(!parent.has(key))parent.set(key,new Map())
   parent=parent.get(key)
  }
  parent.set(file,add('blob',text))
 }
 async function update(hash,pending){
  const old=await tree(s,hash),all=new Map(old.map(e=>[e.name,e]))
  for(const [name,value] of pending){
   const folder=value instanceof Map,mode=folder?'40000':'100644',e=all.get(name)
   if(e&&e.mode!==mode)fail(409,'Tipo de archivo incompatible.')
   all.set(name,{name,mode,hash:folder?await update(e?.hash,value):value})
  }
  const sort=e=>Buffer.from(e.name+(e.mode==='40000'?'/':''))
  const bytes=[...all.values()].sort((a,b)=>sort(a).compare(sort(b))).flatMap(e=>{
   if(/[\0/\uFFFD]/.test(e.name)||!/^[a-f0-9]{40}$/.test(e.hash))fail(400,'Nombre no válido.')
   return [Buffer.from(e.mode+' '+e.name+'\0'),Buffer.from(e.hash,'hex')]
  })
  return add('tree',Buffer.concat(bytes))
 }
 const next=await update(s.head.treeHash,root)
 const actor='Folio web <owner@folio.invalid> '+Math.floor(Date.now()/1000)+' +0000'
 const id=add('commit','tree '+next+'\nparent '+s.head.hash+'\nauthor '+actor+'\ncommitter '+actor+'\n\n'+s.message.replace(/[\r\n\0]/g,' ').slice(0,150)+'\n')
 await publish(s.repo,{base:s.head.hash,commit:id,pack:pack([...objects.values()])})
 s.notify?.(id)
 return id
}