import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,lstatSync} from 'node:fs'
import {join,dirname,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const file=resolve(process.argv[2]),root=dirname(file)
const fromRoot=p=>import(pathToFileURL(join(root,p)).href)
const {cloud,wr,run,config,configFile}=await fromRoot('scripts/cli.mjs')
const {newConcept,noteLinks,parseNote}=await fromRoot('core/web/okf.js')
assert.equal(file,configFile)
const {vars,account_id,name,artifacts}=config()
assert(name===vars.ARTIFACTS_NAMESPACE&&name===artifacts[0].namespace&&vars.REPO==='folio'&&account_id===vars.ARTIFACTS_ACCOUNT_ID)
assert(/^[a-z0-9-]+$/.test(name)&&/^[a-f0-9]{32}$/.test(account_id))
const input=readFileSync(new URL('plantilla.md',import.meta.url),'utf8').replaceAll('\r','')
const pages=[...input.matchAll(/^### (.+)\n\nIdentificador del MCP `([a-z-]+)`\n\n````markdown\n([\s\S]+?)\n````$/gm)]
const ids=pages.map(p=>p[2])
assert.deepEqual(ids,['cartera-pioneros','tareas-pioneros','encargos-pioneros','mesa-pioneros','gastos-pioneros'])
const entries=pages.map(([,title,id,body])=>{
 const text=newConcept(title,{},body.split('\n'),{status:'draft'})
 const note=parseNote(text,id)
 assert(note.okf&&note.heading===title)
 for(const dest of noteLinks(note,id))assert(ids.includes(dest),'Enlace fuera de la plantilla')
 return ['notes/'+id+'.md',text]
})
const cwd=join(root,'cuaderno')
for(const dir of [cwd,join(cwd,'notes')])assert(lstatSync(dir).isDirectory())
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^GIT_/i.test(k)))
Object.assign(env,{GIT_TERMINAL_PROMPT:'0',GIT_AUTHOR_NAME:'Pioneros',GIT_AUTHOR_EMAIL:'pioneros@folio.invalid',GIT_COMMITTER_NAME:'Pioneros',GIT_COMMITTER_EMAIL:'pioneros@folio.invalid'})
const git=(...args)=>run('git',args,{cwd,env}).trim()
const url='https://'+account_id+'.artifacts.cloudflare.net/git/'+name+'/folio.git'
assert(git('remote','get-url','--all','origin')===url&&git('remote','get-url','--push','--all','origin')===url,'Destino incorrecto')
assert(git('branch','--show-current')==='main'&&!git('status','--porcelain'),'Se requiere main limpio')
const existing=entries.filter(([f])=>lstatSync(join(cwd,f),{throwIfNoEntry:false}))
const marker='Pioneros · Instalar mesa de trabajo'
const installed=git('log','-1','--format=%H','--fixed-strings','--grep='+marker,'--','notes/mesa-pioneros.md')
if(installed){
 assert(existing.length===entries.length&&entries.every(([f,v])=>git('show',installed+':'+f)===v.trim()),'Revisá la mesa existente')
}else{
 assert(!existing.length,'Hay páginas homónimas. No se sobrescribieron.')
}
cloud()
const key=JSON.parse(wr('artifacts','repos','issue-token','folio','--namespace',name,'--scope','write','--ttl','1800','--json'))
assert(key.plaintext&&key.scope==='write')
Object.assign(env,{GIT_CONFIG_COUNT:'3',GIT_CONFIG_KEY_0:'http.'+url+'.extraheader',GIT_CONFIG_VALUE_0:'Authorization: Bearer '+key.plaintext,GIT_CONFIG_KEY_1:'http.followRedirects',GIT_CONFIG_VALUE_1:'false',GIT_CONFIG_KEY_2:'credential.helper',GIT_CONFIG_VALUE_2:''})
const remote=()=>git('ls-remote','origin','refs/heads/main').split(/\s/)[0]
const before=remote()
if(!installed){
 assert.equal(before,git('rev-parse','HEAD'),'Sincronizá primero')
 for(const [f,v] of entries)writeFileSync(join(cwd,f),v,{flag:'wx'})
 const files=entries.map(([f])=>f)
 git('add','--',...files)
 git('commit','--only','-m',marker,'--',...files)
}
const head=git('rev-parse','HEAD')
if(before!==head){
 assert(git('log','-1','--format=%s')===marker&&git('rev-parse','HEAD^')===before,'Sincronizá antes de continuar')
 git('push','origin','HEAD:refs/heads/main')
}
assert.equal(remote(),head)
console.log(installed?'Mesa existente verificada':'Mesa instalada',head)
console.log(vars.ORIGIN.replace('://'+name+'.','://'+name+'-web.')+'/?pagina=mesa-pioneros&lang=es')
