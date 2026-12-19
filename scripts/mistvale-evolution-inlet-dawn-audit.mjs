// Audit the open-map wins using the original no-seed V13.12 observer.
// The tactical driver gets neither the map key nor any prior trajectory.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {home,opponent} from './mistvale-evolution-tideline-base.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {hunt} from './mistvale-evolution-inlet-dawn-hunt.mjs'
import {drive} from './mistvale-evolution-inlet-retry-capital.mjs'

const series='ff451360fe53a100910efb893bd8c63249765e14945ff9865155fb1aba4d8eab'
const path=join(home,'../inlet-dawn'),source=join(path,series)
const parent=get(source,'plan'),input=get(source,'rows')
const {map,seat,risk,old}=parent
assert.deepEqual([digest(parent),digest(input),map.config.fog,parent.split,parent.opponent],
  [series,get(source,'summary').hash,'off','search',opponent])
const fit=join(home,'../cairn/fit',risk),model=get(fit,'model')
assert.equal(digest(model),get(fit,'summary').model)
const wins=get(source,'winners')
assert.deepEqual(wins,input[0].paid.filter(t=>t.result.win))
assert.equal(wins.length,2)

function impacts(trace){
  const g=open(map.config),shots=[]
  try{
    const hp=id=>g.view().units.find(t=>t.id===id)?.hp??0
    for(const [k,r,a] of trace){
      const attack=a.kind==='attack',before=attack&&hp(a.target)
      g.act(a)
      if(attack)shots.push({seat:k,round:r,unit:a.id,target:a.target,before,after:hp(a.target)})
    }
    return shots
  }finally{g.dispose()}
}
const plan={series,rows:digest(input),revision:version([...sources('mistvale-evolution-inlet-dawn-audit.mjs')]),
  map,seat,split:'search',opponent,engine:environment(),decision:'observer',sourceDecision:'protectedView'}
const key=digest(plan),dir=join(path,'audit',key),verify=process.argv.includes('--verify')
const M=native(),restore=installKnownForts(M),mask=observer(M)
try{
  const rows=wins.map(t=>{
    const {one,link,receipt}=verified(source,series,map,seat,t.arm)
    assert.deepEqual([link,one.data.combat,terminal(one.data,seat),one.data.repairs],
      [t.link,parent.combat,t.result,[]])
    const driver=(P,ctx,base,note)=>hunt(P,ctx,drive(P,ctx,base,note,model,old.q),t.q)
    const fresh=game(M,mask,map,seat,driver)
    const hash=digest(fresh)
    assert.deepEqual([hash,digest(one),check(M,map,fresh,seat)],[t.repeat,t.repeat,receipt])
    const shots=impacts(fresh.data.trace)
    assert.ok(shots.some(s=>s.round===5&&s.seat===seat&&s.target===6&&!s.after))
    const incoming=shots.filter(s=>s.target===7)
    assert.equal(Math.min(...incoming.map(s=>s.after)),1)
    const defeated=shots.find(s=>s.seat===seat&&s.target===1&&!s.after)
    assert.ok(defeated)
    return {arm:t.arm,link,hash,receipt,shots,defeated}
  })
  const summary={key,series,hash:digest(rows),equal:rows.length,
    commands:rows.reduce((n,r)=>n+r.receipt.n,0),repairs:0,defeated:rows.map(r=>r.defeated)}
  for(const [k,v] of Object.entries({plan,rows,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify(summary))
}finally{mask.close();restore()}
