// Independent native replay of every archived winning trace. Restore maps
// from the initial training series, not the controller that claims a win.
import assert from 'node:assert/strict'
import {join,dirname,basename} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {path,get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
const book='432cff3f9fe30c2cef11ab4070c0f28bb6c894ea7bb45edbf96c1c655f070b14',hash='e066731db838ae1f1d5d7105fdd7074e8d13e1971586c61432588602b60cda89'
const rescue='a90d83a848e1ffad1c669a7fecb916a1d7dfb630c43215a4a3b9eed02353d3c4'
const base=join(home,'..'),url=new URL(import.meta.url)
const tag='inlet-certificate/'+book
function plan(folder,key){
  const p=get(join(base,folder,key),'plan')
  assert.deepEqual([digest(p),p.split],[key,'search'])
  return p
}
function proof(M,{map,t}){
  const {i,seat,index,players}=t
  assert.deepEqual([map.i,map.index,map.players],[i,index,players])
  assert.ok(t.won.length>0)
  assert.equal(new Set(t.won.map(w=>w.hash)).size,t.won.length)
  let actions=0,stream=null
  for(const w of t.won){
    const role=w.arm==='base'?null:seat
    const file=join(base,w.file),dir=dirname(dirname(file)),key=basename(dir)
    assert.equal(file,path(dir,map,role,w.arm))
    const {link,one,receipt}=verified(dir,key,map,role,w.arm)
    const r=terminal(one.data,seat)
    stream??=one.data.combat
    assert.deepEqual([r.win,r.winner,r.hash,r.rounds,r.losses,link,one.data.repairs,one.data.combat],
      [true,seat,w.hash,w.rounds,w.losses,w.link,[],stream])
    assert.deepEqual(check(M,map,one,role),receipt)
    assert.deepEqual([receipt.hash,receipt.n],[w.hash,r.actions])
    actions+=r.actions
  }
  return {index,i,seat,players,traces:t.won.length,actions}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  batch(url,tag,null,job=>proof(M,job))
}
if(isMainThread&&import.meta.main){
  const dir=join(home,'book',book),rows=get(dir,'rows'),b=plan('inlet/book',book)
  assert.deepEqual([b.engine,digest(rows),rows.length],[environment(),hash,540])
  const origin=plan('estuary/rescue',rescue).origin
  const maps=new Map()
  for(const [key] of plan('estuary/bootstrap',origin).inputs){
    const p=plan('estuary/series',key)
    for(const m of p.maps){
      // The bootstrap also includes six earlier batches used for fitting.
      if(m.index<100)continue
      assert.ok(m.index>=100&&m.index<=129&&m.config.seed>0&&m.config.seed<0x80000000)
      if(maps.has(m.i))assert.deepEqual(maps.get(m.i),m)
      maps.set(m.i,m)
    }
  }
  assert.equal(maps.size,180)
  for(const [i,m] of maps){
    const seats=rows.filter(t=>t.i===i).map(t=>t.seat).sort()
    assert.deepEqual(seats,Array.from({length:m.players},(_,j)=>j))
  }
  const jobs=rows.map(t=>({t,map:maps.get(t.i)}))
  const proofs=await batch(url,tag,jobs,null,Number(process.env.TIDELINE_THREADS||3))
  proofs.sort((a,b)=>a.i-b.i||a.seat-b.seat)
  const sum=k=>proofs.reduce((n,t)=>n+t[k],0)
  const single=proofs.filter(t=>t.traces===1)
  const totals={book,hash,maps:maps.size,seats:proofs.length,traces:sum('traces'),actions:sum('actions'),
    one:single.length,multiple:proofs.length-single.length}
  assert.deepEqual([totals.seats,totals.traces],[540,1228])
  const revision=version([...sources('mistvale-evolution-inlet-certificate.mjs')])
  write(dir,'certificate-'+revision,{revision,origin,totals,proofs,single},process.argv.includes('--verify'))
  console.log(JSON.stringify({revision,...totals}))
}
