import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
export async function test({ordinary}){
  assert(!ordinary.includes('folio_read_text')&&!ordinary.includes('folio_propose_text'))
  const code=readFileSync(new URL('main.mjs',import.meta.url),'utf8')
  const grants=JSON.parse(code.match(/const permits = (\[[^\n]*\])/)[1])
  assert([1,2].includes(grants.length)&&grants.every(x=>/^[0-9a-f]{64}$/.test(x)))
  assert.equal(grants.length,new Set(grants).size)
  assert(!grants.includes(createHash('sha256').update('').digest('hex')))
  return true
}
