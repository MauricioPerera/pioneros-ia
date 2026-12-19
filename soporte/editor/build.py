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
a=a.replace('  pages=data.pages\n','  pages=data.pages\n  conectarMesa()\n').replace('finally {saving=null}','finally {saving=null;revisarMesa()}')
a+="\n"+txt('online.js')+"\n"+txt('resumen.js')
save(w/'app.js',a)
h=txt(w/'index.html').replace('</header>','</header>').replace('<button data-i18n id="assistant"','<button id="sharePage" title="Copiar enlace privado" aria-label="Copiar enlace privado">Enlace</button><button data-i18n id="assistant"').replace('</head>','').replace('<body>','<link rel="stylesheet" href="/online.css">\n<body>').replace('Cuaderno local','Cuaderno privado')
save(w/'index.html',h.replace('Git local','Cloudflare Artifacts'))
shutil.copyfile('online.css',w/'online.css')
print('Interfaz oficial + adaptador web. Sin notas en los recursos estáticos.')
