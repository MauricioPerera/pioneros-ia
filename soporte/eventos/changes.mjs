// Compare the two immutable trees of a push, never the current tip of main.
import {validId} from './.official/core/web/okf.js'

const safeId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(s)
const states=new Set(['Pendiente','En curso','En revisión','Hecho','Revisado'])
export function cards(text){
 const out=new Map()
 for(const m of text.matchAll(/^```folio-db\s*\n([\s\S]*?)^```\s*$/gm)){
  const [schema,...rows]=m[1].trim().split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line))
  if(!safeId(schema.id)||!schema.fields?.some(f=>f.id==='status'))continue
  for(const row of rows)if(safeId(row.id)&&states.has(row.status)){
   out.set(schema.id+'/'+row.id,row.status)
  }
 }
 return out
}
export function moves(before,after){
 const a=cards(before),b=cards(after),changes=[]
 for(const [card,to] of b){
  const from=a.get(card)
  if(from&&from!==to)changes.push({card,from,to})
 }
 return changes
}
export async function describe(env,before,after){
 const result={pages:[],moves:[],partial:false}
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
     for(const change of moves(await blobs[0].text(),await blobs[1].text())){
      if(result.moves.length>=20){result.partial=true;break}
      result.moves.push({page,...change})
     }
    }catch{result.partial=true}
   }
  }
  await walk(...await Promise.all([root(before),root(after)]),'')
 }catch{result.partial=true}
 return result
}
