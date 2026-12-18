import {canonical,contributionPath,validateContribution,closed} from '../core/web/contributions.js'
import {editingEnabled} from './reader-config.mjs'
import {editable,record,sameRecord} from './mobile-model.mjs'
import {canChange} from './extensions.mjs'
import {hash,fail} from './common.mjs'
import {imported,privateReader,privateItem} from './contexto.mjs'

export const changeName='folio_propose_update'
export function proposalTools(access,base){
  if(!access.write||!privateReader(access))return []
  const datos=base.find(t=>t.name==='folio_propose_contribution').inputSchema.properties.aporte.properties.datos
  return [{name:changeName,description:'Solo a petición expresa. Prepara una versión de un borrador editable para revisión del titular. Conserva el ID, origen y relaciones. Incluye todos los datos deseados. No publica hasta aprobación. fuente es el ID privado opcional de un mensaje, nunca copies su contenido sin permiso.',
    annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:false,openWorldHint:false},
    inputSchema:{type:'object',additionalProperties:false,required:['id','rev','datos'],properties:{
      id:{type:'string',pattern:contributionPath.source},rev:{type:'string',pattern:'^[a-f0-9]{64}$'},datos,fuente:{type:'string',pattern:contributionPath.source}}}}]
}
export async function prepareChange(ctx,access,input){
  const {env}=ctx
  if(!privateReader(access)||!access.write||!editingEnabled(env))fail('OUT_OF_SCOPE')
  if(!closed(input,['id','rev','datos','fuente'])||!contributionPath.test(input.id)||!Array.isArray(input.datos))fail('INVALID_CONTRIBUTION')
  const old=await record(ctx,input.id)
  if(!old||old.rev!==input.rev||imported(old)||!await editable(ctx,old))fail('REVIEW_REQUIRED')
  const next={...canonical(old),datos:input.datos}
  if(validateContribution(next,access.requireReference)||!canChange(old,next)||sameRecord(old,next))fail('INVALID_CONTRIBUTION')
  if(input.fuente){
    if(!contributionPath.test(input.fuente))fail('INVALID_SOURCE')
    const f=ctx.state.files.get(input.fuente)
    if(f)await ctx.index.hydrate([f])
    if(!imported(f&&ctx.index.record(f))&&!await privateItem(env,input.fuente))fail('INVALID_SOURCE')
  }
  const id=hash(crypto.randomUUID())
  const expires=Math.floor(Date.now()/1000)+86400
  await env.ESTADO.prepare('INSERT INTO folio_changes(project,proposal,target,revision,value,expires) VALUES(?,?,?,?,?,?)')
    .bind(env.PROJECT,id,old.id,old.rev,JSON.stringify({data:canonical(next),fuente:input.fuente}),expires).run()
  return {estado:'pendiente de aprobación',id:old.id,rev:old.rev,url:env.ORIGIN+'/f/propuesta/'+id,expires}
}
export async function reviewChange(ctx,id){
  const {env}=ctx
  const proposal=await env.ESTADO.prepare('SELECT * FROM folio_changes WHERE project=? AND proposal=? AND expires>?')
    .bind(env.PROJECT,id,Math.floor(Date.now()/1000)).first()
  if(!proposal)fail('NOT_AVAILABLE')
  const item=await record(ctx,proposal.target)
  if(!item||item.rev!==proposal.revision||imported(item)||!await editable(ctx,item))fail('NOT_AVAILABLE')
  const {data}=JSON.parse(proposal.value)
  if(!canChange(item,data)||validateContribution(data,env.REQUIRE_REFERENCE==='true'))fail('INVALID_CONTRIBUTION')
  return {item,data}
}
