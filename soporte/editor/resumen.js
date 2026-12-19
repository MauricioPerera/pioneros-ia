// Derivado de las tablas editables. No crea copias de los registros.
function indicadoresFolio(){
 let panel=document.getElementById('resumenPioneros')
 if(!panel){
  panel=document.createElement('section')
  panel.id='resumenPioneros'
  document.getElementById('tools').before(panel)
 }
 panel.replaceChildren()
 const add=(parent,tag,text,cls)=>{
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(text!=null)el.textContent=text
  parent.append(el)
  return el
 }
 const bar=(box,label,n,max,value)=>{
  const line=add(box,'div',null,'measure')
  add(line,'span',label)
  const track=add(line,'progress')
  track.max=max||1
  track.value=n
  track.setAttribute('aria-label',label)
  add(line,'b',value)
 }
 const db=(id,key)=>{
  const p=byId(id)
  if(!p||hidden(p))return
  return (p===page?blocks:parseBlocks(docFor(p).lines)).find(b=>b.type==='database'&&b.schema.id===key)
 }
 if(['mesa-pioneros','cartera-pioneros','tareas-pioneros'].includes(page?.id)){
  const tasks=db('tareas-pioneros','tareas'),projects=db('cartera-pioneros','proyectos')
  if(!tasks||!projects)return
  const rows=tasks.rows,done=r=>r.status===(tasks.schema.workflow?.done||tasks.schema.fields.find(f=>f.id==='status').options.at(-1))
  add(panel,'h3','Avance por proyecto')
  add(panel,'p',rows.filter(done).length+' de '+rows.length+' tareas completadas · '+rows.filter(r=>r.status==='En revisión').length+' en revisión · '+rows.filter(r=>!done(r)&&r.priority==='Alta').length+' de prioridad alta abiertas')
  for(const project of projects.rows){
   const list=rows.filter(r=>r.project?.includes(project.id)),n=list.filter(done).length
   bar(panel,project.title,n,list.length,n+' / '+list.length)
  }
 }
 if(page?.id!=='gastos-pioneros')return
 const data=db(page.id,'gastos')
 if(!data)return
 const known=new Set(Intl.supportedValuesOf('currency'))
 const rows=data.rows.filter(r=>r.status==='Registrado'&&known.has(r.currency)&&r.date&&Number.isFinite(r.total)&&r.total>0)
 const rest=data.rows.length-rows.length
 add(panel,'h3','Gastos por mes')
 add(panel,'p',rows.length+' registrados · '+rest+' por revisar'+(!data.rows.length?' · Enviá tu primer comprobante a Dot.':''))
 for(const code of new Set(rows.map(r=>r.currency))){
  const all=rows.filter(r=>r.currency===code)
  const months=[...new Set(all.map(r=>r.date.slice(0,7)))].sort().reverse()
  const root=add(panel,'div',null,'currency')
  const header=add(root,'div',null,'period'),total=add(header,'strong')
  const selector=add(header,'select')
  selector.setAttribute('aria-label','Mes en '+code)
  for(const m of months)add(selector,'option',m).value=m
  const group=add(root,'div')
  const fmt=new Intl.NumberFormat('es-MX',{style:'currency',currency:code,currencyDisplay:'code'})
  const unit=10**fmt.resolvedOptions().maximumFractionDigits
  const sum=list=>list.reduce((s,r)=>s+Math.round(r.total*unit),0)
  const money=v=>fmt.format(v/unit)
  selector.onchange=()=>{
   group.replaceChildren()
   const m=selector.value,when=new Date(m+'-01T00:00:00Z')
   when.setUTCMonth(when.getUTCMonth()-1)
   const prev=when.toISOString().slice(0,7)
   const current=all.filter(r=>r.date.startsWith(m)),last=all.filter(r=>r.date.startsWith(prev))
   const n=sum(current),prior=sum(last)
   total.textContent=money(n)
   add(group,'p',current.length+' comprobante(s) · Promedio '+money(n/current.length))
   add(group,'p',last.length?'Variación frente a '+prev+' · '+money(n-prior)+(prior?' ('+((n-prior)/prior*100).toFixed(1)+' %)':''):'Sin registros en '+prev+' para comparar')
   const counts=new Map()
   for(const r of current){const label=r.category||'Otros';counts.set(label,(counts.get(label)||0)+sum([r]))}
   for(const [label,v] of [...counts].sort((a,b)=>b[1]-a[1]))bar(group,label,v,n,money(v))
  }
  selector.onchange()
 }
}
let refreshingPioneros=false
async function revisarMesa(){
 const p=page
 const idle=()=>!document.hidden&&!dirty&&!saving&&!document.querySelector('dialog[open]')&&!document.activeElement?.matches('input,textarea,select,[contenteditable=true]')
 if(refreshingPioneros||!p||!['mesa-pioneros','tareas-pioneros','cartera-pioneros','gastos-pioneros','encargos-pioneros'].includes(p.id)||!idle())return
 refreshingPioneros=true
 try{
  const data=await api('pages')
  if(page===p&&idle()){refreshPages(data);indicadoresFolio()}
 }catch{if(page===p&&idle())status.textContent='Revisá la conexión para actualizar'}
 finally{refreshingPioneros=false}
}
window.addEventListener('focus',revisarMesa)
document.addEventListener('visibilitychange',revisarMesa)
setInterval(revisarMesa,60000)
