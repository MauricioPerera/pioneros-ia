// Derivado de las tablas editables. No crea copias de los registros.
function indicadoresFolio(){
 let panel=document.getElementById('resumenPioneros')
 if(!panel){
  panel=document.createElement('section')
  panel.id='resumenPioneros'
  document.getElementById('tools').before(panel)
 }
 const periodos=new Map([...panel.querySelectorAll('.period select')].filter(el=>el.dataset.manual).map(el=>[el.getAttribute('aria-label'),el.value]))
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
  const elegido=periodos.get('Mes en '+code)
  if(months.includes(elegido)){selector.value=elegido;selector.dataset.manual='1'}
  selector.onchange=e=>{
   if(e)selector.dataset.manual='1'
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
let canalMesa,pendienteMesa=false,leyendoMesa=false,reintentoMesa,pausaMesa=1000
function conectarMesa(){
 if(canalMesa)return
 clearTimeout(reintentoMesa)
 const ws=canalMesa=new WebSocket('wss://'+location.host+'/api/live')
 ws.onopen=()=>{
  if(ws!==canalMesa)return
  document.documentElement.dataset.live='connected'
  pausaMesa=1000
  pendienteMesa='conexion' // Cubrir el intervalo entre la lectura inicial y la conexión.
  revisarMesa()
 }
 ws.onmessage=({data})=>{
  if(ws!==canalMesa||!/^([a-f0-9]{40})$/.test(data))return
  document.documentElement.dataset.live='pending'
  pendienteMesa=data
  revisarMesa()
 }
 ws.onclose=({code})=>{
  if(ws!==canalMesa)return
  document.documentElement.dataset.live='offline'
  canalMesa=null
  if(code===4001){status.textContent='Renová tu sesión para recibir cambios';return}
  reintentoMesa=setTimeout(conectarMesa,pausaMesa+Math.random()*500)
  pausaMesa=Math.min(60000,pausaMesa*2)
 }
}
async function revisarMesa(){
 const libre=()=>!dirty&&!saving&&[...document.querySelectorAll('dialog[open]')].every(d=>d.canSync?.())&&!document.activeElement?.matches('article input,article textarea,[contenteditable=true]')
 if(!pendienteMesa||leyendoMesa||!libre())return
 leyendoMesa=true
 const evento=pendienteMesa,actual=page,rev=page?.rev
 pendienteMesa=false
 try{
  const data=await api('pages?evento='+evento)
  if(libre()&&page===actual&&page?.rev===rev){
   const cambio=data.pages.length!==pages.length||data.pages.some(p=>byId(p.id)?.rev!==p.rev)
   if(!pendienteMesa)document.documentElement.dataset.live='connected'
   if(!cambio)return
   const x=scrollX,y=scrollY
   const scrolls=()=>document.querySelectorAll('article .dbScroll,article .boardColumn,aside nav')
   const pos=[...scrolls()].map(el=>[el.scrollLeft,el.scrollTop])
   refreshPages(data)
   if(page?.id===actual?.id){
    window.scrollTo(x,y)
    scrolls().forEach((el,i)=>{if(pos[i])el.scrollTo(...pos[i])})
   }
   document.querySelector('dialog.workspace[open]')?.syncPages(pages,data.head)
  }else pendienteMesa||=evento
 }catch{
  status.textContent='Revisá la conexión para actualizar'
  canalMesa?.close()
 }finally{
  leyendoMesa=false
  if(pendienteMesa&&libre())queueMicrotask(revisarMesa)
 }
}
document.addEventListener('folio-idle',revisarMesa)
document.addEventListener('focusout',()=>queueMicrotask(revisarMesa))
document.addEventListener('close',revisarMesa,true)
window.addEventListener('pagehide',()=>{
 clearTimeout(reintentoMesa)
 const ws=canalMesa
 canalMesa=null
 ws?.close()
})
window.addEventListener('pageshow',e=>{if(e.persisted)conectarMesa()})
if(Array.isArray(pages))conectarMesa()
