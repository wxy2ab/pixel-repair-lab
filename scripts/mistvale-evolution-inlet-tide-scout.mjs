// Adaptive SEARCH-only replays on the five unresolved seats. Also run
// a single unselected pass on the three original rally victories.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {root as reserve} from './mistvale-evolution-inlet-hex-rescue-reserve.mjs'
import {root as prior,inputs} from './mistvale-evolution-inlet-tide-strike-early.mjs'
import {driver,tactics} from './mistvale-evolution-inlet-tide-march.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-scout.mjs')])
export const root=join(home,'tide-scout',revision)
export function loadZone(){
  const m=get(join(home,'../inlet-tide-zone','a69b910f96c864d58df6a12a1c549652de7bc80ceb13c3a3420072f2e060a0b6'),'model')
  eq(digest(m),'2979802bb6a1d8c61867aaf0967dc8886085797877ea9e051bbd4df84506f5f7')
  return m
}
export function next(h){
  if(!h.length)return 'scout'
  const best=h.slice().sort((a,b)=>a.foe-b.foe||b.hits-a.hits)[0]
  const picks=best.foe<=34||best.hits>=2?['guard','escort','raid']:
    best.y.rounds<=9?['raid','guard','right']:['left','right','escort']
  return [...picks,...tactics].find(k=>!h.some(t=>t.arm===k))
}
const physical=trace=>digest(trace.filter(([s,r,a])=>a.kind!=='order'))
export function run(limit,verify){
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=6)
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {plan:p,queue}=inputs(),model=loadZone(),last=get(prior,'summary')
    eq([digest(p),last.remaining],[last.key,queue.filter(t=>!t.keep).map(t=>[t.i,t.seat])])
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const plan={split:'search',revision,source:digest(last),model:digest(model),tactics,
      usage:'adaptive offline only',parents:queue.map(t=>[t.i,t.seat,t.keep,t.choices[0].link])}
    save(root,'plan',plan,verify);console.log(root)
    let chain=digest(plan)
    const jobs=queue.map(t=>({...t,h:[]}))
    for(let pass=1;pass<=limit;pass++){
      for(const job of jobs){
        const {i,seat,map,h,keep}=job,parent=job.choices[0],arm=next(h)
        if(keep&&pass>1||h.some(t=>t.y.win))continue
        const ref=verified(join(reserve,'pass-'+parent.pass,i+'-'+seat),parent.key,map,seat,parent.arm)
        eq(ref.link,parent.link)
        const d=join(root,'pass-'+pass,i+'-'+seat),done=existsSync(join(d,'done.json'))
        if(verify)assert.ok(done)
        if(!verify&&existsSync(join(root,'STOP')))return
        const ticket={chain,i,seat,pass,arm,parent:parent.link,prior:digest(h)},key=digest(ticket)
        save(d,'plan',ticket,verify||done)
        const raw=rollout(M,mask,map,seat,arm,d,key,driver(model,parent.q,arm),ref,null,verify,done)
        const {one,receipt,link}=verified(d,key,map,seat,arm)
        eq([receipt.hash,link,receipt.repairs,receipt.n],[raw.y.hash,raw.link,0,raw.y.actions])
        const count=name=>one.orders[seat].filter(t=>t.step===name).length
        const id=physical(one.data.trace)
        const page={...raw,i,seat,pass,keep,foe:one.data.result.lordHP[1-seat],id,
          duplicate:id===physical(ref.one.data.trace)||h.some(t=>t.id===id),hits:count('hit'),
          deployed:count('deploy'),rallies:count('rally')}
        save(d,'done',page,verify||done);h.push(page);chain=digest(page)
      }
      const rows=jobs.flatMap(t=>t.h),won=rows.filter(r=>r.y.win),gains=won.filter(r=>!r.keep)
      const remaining=jobs.filter(t=>!t.keep&&!t.h.some(v=>v.y.win)).map(t=>[t.i,t.seat])
      const status={chain,pass,n:rows.length,distinct:rows.filter(r=>!r.duplicate).length,
        retained:won.length-gains.length,gains:gains.map(r=>[r.i,r.seat,r.arm,r.link]),solved:96-remaining.length,remaining}
      save(root,'round-'+pass,status,verify);chain=digest(status)
      console.log(JSON.stringify(status))
      if(!remaining.length||pass===6){save(root,'summary',status,verify);break}
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  assert.ok(['--verify','--run'].includes(process.argv[3]))
  run(Number(process.argv[2]),process.argv[3]==='--verify')
}
