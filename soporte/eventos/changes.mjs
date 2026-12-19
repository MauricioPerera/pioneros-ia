// Compare the two immutable trees of a push, never the current tip of main.
import {validId} from './.official/core/web/okf.js'

const safeId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(s)
const states=new Set(['Pendiente','En curso','En revisión','Hecho','Revisado'])
function rowsByCard(text){
 const out=new Map()
 for(const m of text.matchAll(/^```folio-db\s*\n([\s\S]*?)^```\s*$/gm)){
  const [schema,...rows]=m[1].trim().split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line))
  if(!safeId(schema.id)||!schema.fields?.some(f=>f.id==='status'))continue
  for(const row of rows)if(safeId(row.id)&&states.has(row.status)){
   const key=schema.id+'/'+row.id
   if(out.has(key))throw Error('ambiguous card')
   out.set(key,row)
  }
 }
 return out
}
const assigned=row=>typeof row?.owner==='string'&&row.owner.trim().toLowerCase()==='dot'
const board='tareas-pioneros'
function compare(before,after,page){
 const a=rowsByCard(before),b=rowsByCard(after),moves=[],assignments=[]
 for(const [card,row] of b){
  const old=a.get(card)
  if(old&&old.status!==row.status)moves.push({page,card,from:old.status,to:row.status})
  if(page!==board||!card.startsWith('tareas/')||assigned(old)===assigned(row))continue
  assignments.push({page,card,action:!assigned(row)?'removed':old?'assigned':'created',status:row.status})
 }
 return {moves,assignments}
}

// Verify each assignment against its immutable revision and the current board.
// Never expose titles, owners or task descriptions in webhook payloads.
export async function verifyAssignments(env,recent){
 const changes=recent.filter(r=>r.assignments?.length)
 if(!changes.length)return
 for(const r of changes)for(const a of r.assignments)a.eligible=false
 try{
  const repo=await env.NOTEBOOK.get(env.REPO)
  const [head]=await repo.log({ref:'main',limit:1})
  const read=async ref=>{
   const file=await repo.readFile({ref,path:'notes/'+board+'.md'})
   if(!file||file.size>262144)throw Error('board')
   return rowsByCard(await file.text())
  }
  const current=await read(head.hash)
  const byRevision=new Map(recent.map(r=>[r.revision,r]))
  const seen=new Set(),handled=new Set()
  // Use Git ancestry, never the order or timestamp of webhook delivery.
  let r=byRevision.get(head.hash)
  while(r&&!seen.has(r.revision)){
   seen.add(r.revision)
   if(r.partial||r.truncated||r.legacy||r.commits!==1)break
   const candidates=r.assignments.filter(a=>!handled.has(a.card)&&a.action!=='removed'&&a.status==='Pendiente')
   for(const a of [...r.assignments,...r.moves])if(a.page===board)handled.add(a.card)
   if(candidates.length){
    const at=r.revision===head.hash?current:await read(r.revision)
    for(const a of candidates){
     const row=current.get(a.card)
     a.checkedAt=head.hash
     a.eligible=assigned(row)&&row.status==='Pendiente'&&JSON.stringify(row)===JSON.stringify(at.get(a.card))
    }
   }
   r=byRevision.get(r.before)
  }
 }catch{for(const r of changes){r.partial=true;for(const a of r.assignments)a.eligible=false}}
}
export async function describe(env,before,after){
 const result={pages:[],moves:[],assignments:[],partial:false}
 try{
  const repo=await env.NOTEBOOK.get(env.REPO)
  const root=async ref=>{
   if(/^0{40}$/.test(ref))return null
   const [c]=await repo.log({ref,limit:1})
   if(c?.hash!==ref)throw Error('revision')
   return (await repo.readTree(c.treeHash)).find(x=>x.name==='notes'&&x.mode==='40000')?.hash
  }
  const entries=async hash=>new Map((hash?await repo.readTree(hash):[]).map(e=>[e.name,e]))
  let budget=12
  const walk=async (left,right,folder)=>{
   if(left===right)return
   if(--budget<0){result.partial=true;return}
   const [a,b]=await Promise.all([entries(left),entries(right)])
   for(const key of new Set([...a.keys(),...b.keys()])){
    const x=a.get(key),y=b.get(key)
    if(x?.hash===y?.hash)continue
    if(result.pages.length>=10){result.partial=true;break}
    if((y||x).mode==='40000'){
     if(!folder&&key==='fuentes')continue
     if(safeId(key))await walk(x?.hash,y?.hash,folder+key+'/')
     else result.partial=true
     continue
    }
    if(!key.endsWith('.md')||/^(index|log)\.md$/i.test(key))continue
    const page=folder+key.slice(0,-3)
    if(!validId(page)||page.length>160||/^fuentes\//i.test(page))continue
    result.pages.push(page)
    if(x?.mode!=='100644'||y?.mode!=='100644')continue
    try{
     const blobs=await Promise.all([repo.readBlob(x.hash),repo.readBlob(y.hash)])
     if(blobs.some(b=>!b||b.size>262144))throw Error('size')
     const delta=compare(await blobs[0].text(),await blobs[1].text(),page)
     for(const field of ['moves','assignments']){
      const room=20-result[field].length
      if(delta[field].length>room)result.partial=true
      result[field].push(...delta[field].slice(0,room))
     }
    }
    catch{result.partial=true}
   }
  }
  await walk(...await Promise.all([root(before),root(after)]),'')
 }catch{result.partial=true}
 return result
}
