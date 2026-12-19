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
