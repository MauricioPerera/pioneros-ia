import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {mediaReceipts} from './recibos.mjs'

const sha=value=>createHash('sha256').update(String(value)).digest('hex')
test('lookup by full digest is independent of receipt age and position',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec(readFileSync(new URL('../contexto/contexto.sql',import.meta.url),'utf8'))
  const insert=db.prepare('INSERT INTO folio_context VALUES (?,?,?,?,?,?)')
  const access={project:'demo',actor:'bridge'},grant={write:true,dot:false}
  const now=Math.floor(Date.now()/1000)
  const key=sha('event').slice(0,32)
  function add(project,stamp,id,fields,ref){
    const observed=new Date(stamp*1000).toISOString()
    const record={proyecto:project,actor:'process:bridge',status:'context',entidad:'whatsapp-personal',
      origen:{tipo:'whatsapp',observado:observed,clave:'wa-'+id,referencia:ref},
      datos:Object.entries(fields).map(([campo,valor])=>({campo,valor}))}
    insert.run(project,id,observed,JSON.stringify(record),'','')
  }
  const archive=(project,time,hash,type='image/jpeg')=>add(project,time,hash.slice(0,32),
    {tipo:type,'sha-256':hash.slice(0,32)+':'+hash.slice(32)},'ref:archivo:file')
  archive('demo',now-365*86400,sha('old'))
  for(let i=0;i<10000;i++)archive('demo',now-100000-i,sha(i))
  archive('other',now-100000,sha('foreign'))
  archive('demo',now-100000,sha('movie'),'video/mp4')
  add('demo',now-700,key,{tipo:'image',evento:'mensaje',ambito:'propio',chat:'a'.repeat(16)})
  const reads=[]
  const env={DB:{prepare:sql=>({bind:(...args)=>({all(){
    const results=db.prepare(sql).all(...args)
    reads.push(results.length)
    return {results}
  }})})}}
  const call=checks=>mediaReceipts({env,access,grant,input:{checks}})
  assert.equal((await call([])).pending.length,1)
  const samePrefix=sha('old').slice(0,32)+'0'.repeat(32)
  const checks=[sha('old'),sha('new'),sha('foreign'),sha('movie'),samePrefix].map(sha=>({key,sha}))
  checks.push({key:'b'.repeat(32),sha:sha('old')})
  assert.deepEqual(await call(checks),{version:4,found:[true,false,false,false,false,null]})
  assert.deepEqual(reads,[1,1,2])
  await assert.rejects(mediaReceipts({env,access,grant:{dot:true},input:{checks}}))
  await assert.rejects(call([{key,sha:'invalid'}]))
  await assert.rejects(mediaReceipts({env:{DB:{prepare(){throw Error('offline')}}},access,grant,input:{checks}}))
})
