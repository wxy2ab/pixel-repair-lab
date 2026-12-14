// Reproduce each first defeat using the frozen policy, then ask the same
// page-session controller used by Retry chapter for exactly one rematch.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {M,dir} from './mistvale-v10-runtime.mjs'
import {wide10} from './mistvale-v10-drills.mjs'
import {play,hashes} from './benchmark-mistvale-v10.mjs'
await import('../games/mistvale/rematch.js')

const source=url=>readFileSync(url,'utf8').replaceAll('\r\n','\n')
const sha=text=>createHash('sha256').update(text).digest('hex')
const input=source(new URL('fresh.json',dir))
const panel=JSON.parse(input)
const mode=process.argv[2]
assert.ok(['--verify','--write'].includes(mode))
assert.equal(panel.panel,'fresh')
assert.equal(panel.policySHA256,hashes.policySHA256)
const rows=[]
for(const row of panel.rows){
  if(row.v10.won)continue
  const {index}=row,{s,meta}=wide10(index)
  const retry=M.mistvaleRematches()
  const first=play(s,'v10',meta.limit)
  assert.deepEqual(JSON.parse(JSON.stringify(first)),row.v10)
  retry.defeat(s,first.decisions.at(-1)[1])
  const result={index,reason:s.reason,first:first.decisions[0][2],openingSHA256:row.openingSHA256}
  if(retry.ready){
    retry.restart(true)
    const {s:again}=wide10(index)
    assert.equal(sha(JSON.stringify(again)),row.openingSHA256)
    const next=play(again,'v10',meta.limit,retry)
    assert.notEqual(next.decisions[0][2],result.first)
    result.retry=next
  }
  rows.push(result)
  console.log(index,result.first,result.reason,result.retry?.decisions[0][2],result.retry?.reason,result.retry?.rounds,result.retry?.casualties)
}
const result={policySHA256:hashes.policySHA256,freshSHA256:sha(input),
  rematchSHA256:sha(source(new URL('../games/mistvale/rematch.js',import.meta.url))),
  firstWins:panel.scores.v10.wins,firstTotal:panel.n,
  retries:rows.filter(x=>x.retry).length,retryWins:rows.filter(x=>x.retry?.won).length,rows}
const path=new URL('rematch.json',dir),text=JSON.stringify(result,null,2)+'\n'
if(mode==='--write')writeFileSync(path,text)
else assert.equal(source(path),text)
