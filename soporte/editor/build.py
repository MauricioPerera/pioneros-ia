from pathlib import Path as P
import sys,subprocess,shutil,json,hashlib,zipfile,io
root=P(sys.argv[1])
b=P("build")
b.mkdir(exist_ok=True)
assert hashlib.sha256((root.parent/'folio.zip').read_bytes()).hexdigest()=='da8cade84f48cf9a935dc166e4c5254583aae33f3f65bb767142637b7ab7a592'
git=lambda *args:subprocess.check_output(['git','-C',str(root/'cuaderno'),*args])
initial=git('rev-list','--max-parents=0','HEAD').decode().strip()
assert initial=='287f39a9a1bfe155a01becdff2ffecbca3ee8c34'
z=zipfile.ZipFile(io.BytesIO(git('archive','--format=zip',initial,'web','LICENSE','server.js','contributions.js','notebook.js')))
z.extractall(b)
for f in ['src/git.mjs','src/common.mjs','core/web/contributions.js','core/web/okf.js','core/web/vendor/marked/marked.js','core/web/vendor/yaml/yaml.js']:
 dest=b/f
 dest.parent.mkdir(exist_ok=True,parents=True)
 dest.write_bytes(zipfile.ZipFile(root.parent/'folio.zip').read('folio-cloudflare-0.11.0/'+f))
def txt(f):return P(f).read_text('utf8')
def save(f,s):P(f).write_text(s,encoding='utf8',newline='\n')
def cut(t,start,end):return t[t.index(start):t.index(end,t.index(start))]
n=txt(b/'notebook.js')
s=txt(b/'server.js')
n="import {createHash} from 'node:crypto'\n"+cut(n,'import {parseNote','const options')+cut(n,'export const hash','const stat=')+cut(n,'export function describe','function scoped')+cut(n,'function assertUnique','export function lockNotebook')+cut(n,'export function preview','export function refreshManaged')+txt('adapter.mjs')
save(b/'notebook.js',n)
imports='\n'.join(line for line in s.splitlines() if line.startswith('import') and ('from \'./web/' in line or 'from \'./contributions.js' in line or 'from \'./notebook.js' in line and 'lockNotebook' not in line))
s=imports.replace('maintain,refreshManaged,','maintain,')+'\n'+cut(s,'function page(','function assetFolder')+cut(s,'function checkNote','  if(asset) {')+"  if(asset)fail(413,'Guardá el archivo fuera del cuaderno y pegá un enlace.')\n"+cut(s,'  const verb=old','function importBatch') if '  const verb=old' in s else s
assert not 'http.createServer' in s
save(b/'server.js',s+'\nexport {page,save,work,decision,committedIndex,changesSince}\n')
w=b/'web'
shutil.copyfile(w/'vendor/fflate/umd/index.js',w/'fflate.js')
for lib in ['mermaid','katex']:shutil.copyfile(w/('vendor/'+lib+'/dist/'+lib+'.min.js'),w/(lib+'.js'))
a=txt(w/'app.js')
a=a.replace("  const previous=resume?.id&&byId(resume.id)","  const direct=citation.get('pagina')\n  const previous=!direct&&resume?.id&&byId(resume.id)").replace("  if(previous&&!hidden(previous)","  if(direct){const target=byId(direct);if(!target||hidden(target)){list();error('Página no disponible.')}else openPage(target,true)}else if(previous&&!hidden(previous)")
a=a.replace("  page=p\n  $('article')","  page=p\n  requestAnimationFrame(fitPageTitle)\n  const address=new URL(location.href);address.searchParams.set('pagina',p.id);address.searchParams.delete('ficha');window.history.replaceState(null,'',address)\n  $('article')")
a=a.replace("const result = await response.json()","if(response.redirected||!response.headers.get('content-type')?.includes('application/json'))throw Error('Revisá tu sesión antes de recargar. Conservá los cambios pendientes.')\n  const result = await response.json()")
a=a.replace("const response = await fetch('/api/'","if(data?.asset||data?.assets?.length)throw Error('Usá un enlace al archivo en Drive.')\n  const response = await fetch('/api/'")
a=a.replace("i18n('Guardado en Git')","'Guardado en la nube'").replace("setTimeout(flush,1800)","setTimeout(flush,3200)")
a=a.replace('function render() {','function render() {\n  indicadoresFolio()').replace('function changed(event,skip=false) {','function changed(event,skip=false) {\n  indicadoresFolio()')
assert a.count('  pages=data.pages\n')==1 and 'finally {saving=null}' in a
a=a.replace('finally {saving=null}','finally {saving=null;revisarMesa()}')
# Live updates in the web build only. Fail the build if an upstream integration point moves.
def once(src,old,new):
 assert src.count(old)==1,old
 return src.replace(old,new)
a=once(a,"    list()\n    related()\n  }else{","    list()\n    related()\n    render()\n  }else{")
a=once(a,"if(visible)openPage(visible)","if(visible)openPage(visible,visible.id===current?.id)")
a=once(a,"  return {catalog,editors,register,consult:", "  return {catalog,editors,register,pageId:page.id,consult:")
dbui=txt(w/'database-ui.js')
dbui=once(dbui,"  const state={}\n  let notice", """  const viewKey=JSON.stringify([context.pageId,s.id])
  const state=s.id&&context.pageId?(viewStates.get(viewKey)||{}):{}
  if(s.id&&context.pageId)viewStates.set(viewKey,state)
  let notice""")
dbui=once(dbui,'{schema,rows,read:valueOf},open){','{schema,rows,read:valueOf},open,state={}){')
dbui=once(dbui,'  const state={}\n  const editRecord','  const editRecord')
save(w/'database-ui.js',"const viewStates=new Map()\n"+dbui)
pj=once(txt(w/'project-panel.js'),"    const p=picker.selected()",'''    const p=picker.selected()
    if(p?.rec&&!p.doc&&pathFor(p.rec.base)==='cartera-pioneros/proyectos'){
      const tasks=index.bases.find(b=>pathFor(b)==='tareas-pioneros/tareas'&&relatedBase(p,b))
      if(tasks)p.config={...p.config,tasks:[{base:pathFor(tasks),all:false,date:''}]}
    }''')
save(w/'project-panel.js',pj)
ws=txt(w/'workspace.js')
ws=once(ws,"  dialog.oncancel=", """  const notify=()=>document.dispatchEvent(new Event('folio-idle'))
  dialog.dataset.live='enabled'
  dialog.canSync=()=>!busy&&!unsaved&&!controller
    &&(current!=='projects'||!!panels.get(current).panel.querySelector('.pjToolbar'))
  dialog.syncPages=(next,revision)=>{
    const entry=panels.get(current),el=entry.panel
    const pos=el.scrollTop
    const selected=el.querySelector('.pjToolbar select')?.value
    ctx.index=notebookIndex(next)
    ctx.head=revision
    for(const [key,p] of panels){
      if(!p.initialized)continue
      if(key==='ask')continue
      if(key==='view'&&p.panel.syncRows){p.panel.syncRows();continue}
      p.panel.replaceChildren()
      p.initialized=key===current
      if(p.initialized)p.action=p.draw(p.panel,ctx,key==='projects'?{projectKey:selected}:undefined)
    }
    el.scrollTop=pos
  }
  dialog.oncancel=""")
ws=once(ws,"    current=key","    queueMicrotask(notify)\n    current=key")
ws=once(ws,"busy=value;top.inert=value","busy=value;top.inert=value;if(!busy)queueMicrotask(notify)")
ws=once(ws,"dirty(value){unsaved=value}","dirty(value){unsaved=value;if(!value)queueMicrotask(notify)}")
save(w/'workspace.js',ws)
vp=once(txt(w/'view-panel.js'),"  const {bases,catalog}=ctx.index","  let {bases,catalog}=ctx.index")
vp=once(vp,"  reset()\n}", """  panel.syncRows=()=>{
    const prev=base
    ;({bases,catalog}=ctx.index)
    const i=bases.findIndex(b=>b.doc.id===prev?.doc.id&&(prev.db.schema.id?b.db.schema.id===prev.db.schema.id:b.block===prev.block))
    source.replaceChildren(...bases.map((b,j)=>new Option(baseLabel(b),String(j))))
    if(i<0){
      delete panel.syncRows
      panel.replaceChildren()
      viewPanel(panel,ctx,initial)
      return
    }
    source.value=String(i)
    base=bases[i]
    schema=base.db.schema
    try{apply(plan,output.querySelector('.wkCount .wkHint')?.textContent)}
    catch{reset()}
  }
  reset()
}""")
vp=once(vp,'  let base,schema,plan','  let base,schema,plan,viewState={}')
vp=once(vp,'  function reset(){','  function reset(){\n    viewState={}')
vp=once(vp,'result,row=>ctx.jump(base.doc,base.block,row))','result,row=>ctx.jump(base.doc,base.block,row),viewState)')
save(w/'view-panel.js',vp)
a=once(a,'el.hidden=inlinePreview(preview,el.value)','el.hidden=vistaConEnlaces(preview,el.value)')
a+="\n"+txt('online.js')+"\n"+txt('resumen.js')
save(w/'app.js',a)
h=txt(w/'index.html').replace('</header>','</header>').replace('<button data-i18n id="assistant"','<button id="sharePage" title="Copiar enlace privado" aria-label="Copiar enlace privado">Enlace</button><button data-i18n id="assistant"').replace('</head>','').replace('<body>','<link rel="stylesheet" href="/online.css">\n<body>').replace('Cuaderno local','Cuaderno privado')
# Version the adapter modules together so old and new panels cannot mix.
for child,parents in [('project-panel',['workspace']),('database-ui',['app','view-panel']),('view-panel',['workspace']),('workspace',['app']),('app',['index'])]:
 name=child+'.js'
 digest=hashlib.sha256((w/name).read_bytes()).hexdigest()[:12]
 for parent in parents:
  if parent=='index':h=h.replace('/app.js"', '/app.js?v='+digest+'"')
  else:
   target=w/(parent+'.js')
   save(target,txt(target).replace("'./"+name+"'","'./"+name+"?v="+digest+"'"))
save(w/'index.html',h.replace('Git local','Cloudflare Artifacts'))
shutil.copyfile('online.css',w/'online.css')
print('Interfaz oficial + adaptador web. Sin notas en los recursos estáticos.')
