// El editor de Cloudflare usa la vista 0.12 sin escribir código en el Git de notas.
import {fileURLToPath} from 'node:url'
const contributions=new URL('../cuaderno/contributions.js',import.meta.url).href
const server=new URL('../cuaderno/server.js',import.meta.url).href
const filter=`
const contextRow=a=>a?.entidad==='whatsapp-personal'&&a.origen?.tipo==='whatsapp'&&
  a.actor?.startsWith('process:')&&a.status==='draft'&&/^wa-[a-f0-9]{32,33}$/.test(a.origen.clave)&&
  (a.datos.some(d=>['huella-texto','evento'].includes(d.campo))||
   a.origen.referencia?.startsWith('ref:archivo:')&&a.datos.some(d=>d.campo==='tipo'))
export function visiblePage(id,note,text){
  if(!note?.meta?.aporte)return true
  return !contextRow(record(note,id,text,note.meta.aporte.proyecto))
}
`
export async function load(url,context,next){
  const result=await next(url,context)
  if(url!==server&&url!==contributions)return result
  let source=typeof result.source==='string'?result.source:new TextDecoder().decode(result.source)
  const replace=(a,b,n=1)=>{
    if(source.split(a).length!==n+1)throw Error('Versión no reconocida de '+fileURLToPath(url))
    source=source.replaceAll(a,b)
  }
  if(url===contributions){
    replace('if(item)records.set(id,item)','if(contextRow(item))continue; if(item)records.set(id,item)')
    replace('if(!kind)continue','if(!kind||contextRow(a)||contextRow(b))continue')
    source+=filter
  }else{
    replace('import {activity,catalog,','import {visiblePage,activity,catalog,')
    replace('[...notes.keys()].map(id=>page(id,entries.get(pathOf(id))))',
      '[...notes.keys()].filter(id=>visiblePage(id,notes.get(id),entries.get(pathOf(id)))).map(id=>page(id,entries.get(pathOf(id))))',2)
  }
  return {...result,source}
}
