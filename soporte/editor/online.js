$('#sharePage').onclick=async()=>{
 if(!page||!await flush())return
 try{await navigator.clipboard.writeText(location.href);$('#sharePage').textContent='✓';setTimeout(()=>$('#sharePage').textContent='Enlace',1600)}
 catch{prompt('Enlace privado',location.href)}
}
$('#sync').textContent='Actualizar desde la nube'
$('#sync').onclick=async()=>{if(await flush())location.reload()}
$('#attach').title='Insertar enlace a un archivo'
$('#attach').textContent='Referencia'
$('#attach').onclick=()=>{
 const url=prompt('Enlace HTTPS de la fuente o del archivo en Drive')
 if(!url)return
 if(!URL.canParse(url)||new URL(url).protocol!=='https:'||new URL(url).username||new URL(url).password)return error('Usá un enlace HTTPS sin credenciales.')
 const label=prompt('Título de la referencia',new URL(url).hostname)
 if(!label||!page)return
 blocks.push({type:'bullet',value:'['+label.replace(/[\[\]\n]/g,' ')+']('+new URL(url).href.replaceAll(')','%29')+')'})
 render()
 changed()
}
window.addEventListener('beforeunload',e=>{if(dirty||saving){e.preventDefault();e.returnValue=true}})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty)flush()})

function fitPageTitle(){
 title.style.fontSize=''
 if(!title.clientWidth)return
 const px=parseFloat(getComputedStyle(title).fontSize)
 if(title.scrollWidth>title.clientWidth+1)title.style.fontSize=Math.max(19,Math.floor(px*title.clientWidth/title.scrollWidth)-1)+'px'
}
title.addEventListener('input',fitPageTitle)
window.addEventListener('resize',fitPageTitle)
document.fonts.ready.then(fitPageTitle)

// Resolver solo páginas del cuaderno visible. Nunca sustituir el Markdown guardado.
function vistaConEnlaces(preview,text){
 const links=new Map()
 const input=text.replace(/\[([^\]\n]+)\]\(([^\s)]+)\)/g,(raw,label,path,offset)=>{
  if(text[offset-1]==='!'||!path.split(/[?#]/)[0].endsWith('.md'))return raw
  const id=resolveLink(page.id,path)
  const dest=id&&byId(id)
  if(!dest||hidden(dest))return raw
  const url=new URL('/',location.origin)
  url.searchParams.set('pagina',id)
  url.searchParams.set('lang',language)
  links.set(url.href,id)
  return '['+label+']('+url.href+')'
 })
 const rendered=inlinePreview(preview,input)
 for(const a of preview.querySelectorAll('a')){
  const id=links.get(a.href)
  if(!id)continue
  a.removeAttribute('target')
  a.onclick=async e=>{
   if(e.button||e.ctrlKey||e.shiftKey||e.altKey||e.metaKey)return
   e.preventDefault()
   const dest=byId(id)
   if(dest&&!hidden(dest))await navigate(dest)
  }
 }
 return rendered
}
