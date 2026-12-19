import {join} from 'node:path'
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {home} from './mistvale-evolution-tideline-base.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
const keys=['e458b6282a6e9f90c7c5f6d23a60e3336a58a131b5cb52228c5015907a529063','a4bd2e21b31044539288581058ffd5cf8cf30a00a4a1b2db8e0a93af2a279f2e']
const root=join(home,'../inlet-tandem-fog')
const observed=new Map(),rows=[]
for(const key of keys){
  const dir=join(root,key),p=get(dir,'plan'),raw=get(dir,'rows'),s=get(dir,'summary')
  assert.deepEqual([digest(p),s.key,digest(raw),p.map.i,p.seat,p.map.config.fog,p.split],[key,key,s.hash,4663,1,'all','search'])
  for(const r of raw){
    const {one,receipt,link}=verified(dir,key,p.map,p.seat,r.arm),d=one.data
    assert.deepEqual([r.full,r.link,r.result,receipt.n,receipt.hash,d.combat,d.repairs,digest(d.trace.slice(0,r.cut))],
      [digest(one),link,terminal(d,p.seat),d.trace.length,d.hash,p.combat,[],p.prefix])
    if(r.result.win)assert.equal(r.legacyIdentical,true)
    const shots=r.report.own.map(t=>({n:t.offset+1,r:t.round,actor:t.attacker,target:t.target,hp:t.hp,left:t.left}))
    const duplicate=observed.get(d.hash)
    if(!duplicate)observed.set(d.hash,r.arm)
    rows.push({key,arm:r.arm,link,first:r.common+1,result:r.result,legacy:r.legacyIdentical,duplicate:duplicate??null,shots,
      incoming:r.report.incoming,q:r.q})
  }
}
const summary={keys,hash:digest(rows),n:rows.length,unique:observed.size,wins:rows.filter(q=>q.result.win).map(q=>q.arm),
  firstKills:rows.filter(q=>q.shots.some(t=>!t.left)).length,orders:rows.reduce((n,q)=>n+q.result.actions,0)}
write(root,'index',{summary,rows},process.argv.includes('--verify'))
console.log(JSON.stringify(summary))
