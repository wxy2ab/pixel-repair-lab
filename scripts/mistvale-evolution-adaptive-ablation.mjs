// Replay each part of a two-edit rule in isolation. A second offer may
// disappear when the first part is removed. Absence is not a failed action.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {root,packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {adaptiveInput} from './mistvale-evolution-adaptive-input.mjs'
import {gameFor} from './mistvale-evolution-adaptive-stability.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

export function firstChange(a,b){
  const n=Math.max(a.length,b.length)
  for(let i=0;i<n;i++)if(JSON.stringify(a[i])!==JSON.stringify(b[i]))
    return {offset:i,old:a[i],next:b[i]}
  return null
}
function classify(ref,full,early,late,seat){
  for(const x of [ref,full,early,late]){
    assert.equal(x.combat,ref.combat)
    assert.equal(x.hash,traceHash(x.trace))
    assert.equal(x.win,x.result.winner===seat)
  }
  assert.ok(!ref.win&&full.win)
  assert.equal(early.used,1)
  const first=firstChange(ref.trace,early.trace)
  const second=firstChange(early.trace,full.trace)
  const alone=firstChange(ref.trace,late.trace)
  assert.deepEqual(first,firstChange(ref.trace,full.trace))
  assert.ok(first&&second&&first.offset<second.offset)
  if(!late.used)assert.deepEqual(ref,late)
  return {first,second,alone,earlyWin:early.win,lateWin:late.win,lateUsed:late.used,
    result:early.win||late.win?'one-suffices':!late.used?'offer-missing':'two-singles-lost'}
}
export function ablation(verify=false){
  const dir=join(root,'training/mistvale/evolution/adaptive/hard/stability-6')
  const cfg=read(join(dir,'config.json')),book=read(join(dir,'streams-3.json'))
  assert.equal(book.key,digest(cfg))
  const input=adaptiveInput('hard')
  installKnownForts(runtime())
  const key=digest([version([import.meta.url]),input.hash,book])
  const games=[]
  for(const {id,steps,runs} of book.games.filter(t=>t.steps.length===2)){
    const job=cfg.jobs.find(t=>t.stage+'-'+t.i===id),{row,pool}=input.load(job)
    const {a,b,hash}=packed(join(dir,'games',id,'0.json.gz'))
    assert.equal(hash,digest([book.key,job,steps,0,a,b]))
    assert.equal(hash,runs[0].hash)
    assert.equal(a.hash,row.root.hash)
    const path=join(dir,'games',id,'ablation.json.gz')
    if(!existsSync(path)){
      assert.ok(!verify)
      const [early,late]=steps.map(step=>gameFor(row,pool,0,[step]))
      classify(a,b,early,late,row.seat)
      compress(path,{early,late,hash:digest([key,id,early,late])})
    }
    const r=packed(path)
    assert.equal(r.hash,digest([key,id,r.early,r.late]))
    games.push({id,hash:r.hash,...classify(a,b,r.early,r.late,row.seat)})
  }
  const file=join(dir,'ablation.json')
  if(verify||existsSync(file))assert.equal(digest(read(file)),digest({key,games}))
  else save(file,{key,games})
  return games
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(ablation(values.verify)))
}
