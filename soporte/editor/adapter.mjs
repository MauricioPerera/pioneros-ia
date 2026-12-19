import {AsyncLocalStorage} from 'node:async_hooks'
export const sessions=new AsyncLocalStorage()
const state=()=>sessions.getStore()
export function snapshot(rev){
 const s=state()
 if(!rev||rev==='HEAD'||rev===s.head.hash)return s.entries
 if(s.past?.hash===rev)return s.past.entries
 fail(409,'Volvé a cargar las revisiones del proyecto.')
}
export const read=path=>snapshot().get(path)??null
const stat=path=>snapshot().has(path)
export const scan=()=>({entries:new Map([...snapshot()].filter(([k])=>k.endsWith('.md'))),skipped:[]})
export const readBlobs=ids=>new Map(ids.map(id=>[id,state().blobs.get(id)]))
export function git(cmd,...a){
 const s=state()
 switch(cmd){
  case 'branch':return 'main'
  case 'rev-parse':return s.head.hash
  case 'status':return ''
  case 'ls-tree':return a.slice(a.indexOf('--')+1).filter(path=>s.ids.has(path)).map(path=>'100644 blob '+s.ids.get(path)+'\t'+path+'\0').join('')
  case 'cat-file':return String(Buffer.byteLength(s.blobs.get(a[1])))
  case 'log':return a.includes('--raw')?s.raw:s.history.map(c=>c.hash+' '+c.time).join('\n')
  case 'rev-list':return s.past?.hash||''
  case 'merge-base':if(s.past?.hash===a[1])return '';break
 }
 fail(409,'Operación no disponible para esta revisión.')
}
export function transaction(changes,message,settings={}){
 const s=state()
 if(s.changes||settings.expected&&settings.expected.head!==s.head.hash)fail(409,'Cambió el cuaderno.')
 s.changes=settings.auto===false?changes:withIndexes(changes,scan().entries)
 assertUnique([...s.entries.keys(),...s.changes.keys()])
 s.message=message
 s.notify=settings.onCommit
 return s.changes.size
}