// Establish the first command at which strict improvement of a won game
// becomes impossible. A cutoff is never an inferred battle result.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources,native} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {root as archive} from './mistvale-evolution-inlet-ladder-climb.mjs'
import {root as input,pilot} from './mistvale-evolution-inlet-splice-budget.mjs'
import {dominated} from './mistvale-evolution-inlet-splice-game.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-splice-cut.mjs')].sort())
export const root=join(home,'splice-cut',revision)
const methods=['fixed','original','quality','work']
export function bound(M,m,seat,b,t,one){
  assert.ok(b.win&&m.config.seed>0&&m.config.seed<0x80000000)
  const {data:d}=one,g=open(m.config),{offset}=t.edit
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),traceHash(d.trace),d.repairs],
      [d.combat,m.terrain,d.hash,[]])
    g.s.rng=g.s.rng>>>0
    eq([terminal(d,seat),d.trace[offset]],[t.y,[seat,t.edit.round,t.edit.action]])
    let prior=0,round=0,cut,orphan=false
    for(let i=0;i<d.trace.length;i++){
      const [k,r,a]=d.trace[i],prev=d.trace[i-1]
      eq([g.side,g.s.round],[k,r])
      if(!prev||prev[0]!==k||prev[1]!==r)orphan=false
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true;g.remnantTurns[k]++
      }
      assert.ok(g.act(a))
      const losses=g.result().losses[seat]
      assert.ok(g.s.round>=round&&losses>=prior)
      round=g.s.round;prior=losses
      if(!cut&&i>=offset&&g.s.phase==='playing'&&dominated(b,round,losses))cut={count:i+1-offset,round,losses}
    }
    eq(g.result(),d.result)
    if(cut)assert.ok(!improves(b,t.y))
    return {offset,link:t.link,cut:cut??null,count:cut?.count??d.trace.length-offset}
  }finally{g.dispose()}
}
export function charge(b,results,order,bounds,cap=2*b.actions){
  eq([...order].sort((a,b)=>a-b),results.map((_,i)=>i))
  assert.ok(cap>=b.actions&&b.win)
  const row={orders:b.actions,tried:0,cut:0,partial:0,first:0,hit:0,rounds:0,losses:0}
  for(const i of order){
    if(row.orders===cap)break
    const {offset,count,cut,link}=bounds[i],t=results[i]
    eq([offset,link],[t.edit.offset,t.link])
    assert.ok(Number.isSafeInteger(count)&&count>0)
    if(cut)assert.ok(count===cut.count&&dominated(b,cut.round,cut.losses))
    const left=cap-row.orders
    row.tried++
    row.orders+=Math.min(count,left)
    if(count>left){row.partial++;break}
    if(cut){row.cut++;continue}
    assert.equal(offset+count,t.y.actions)
    if(!improves(b,t.y))continue
    row.hit=1;row.first=+(row.tried===1)
    row.rounds=b.rounds-t.y.rounds;row.losses=b.losses-t.y.losses
    break
  }
  return row
}
const blank=()=>({maps:0,cases:0,cap:0})
function accumulate(t,rows){
  t.maps++
  for(const r of rows){
    t.cases++;t.cap+=r.cap
    for(const [k,v] of Object.entries(r.results)){
      const a=t[k]??={}
      for(const [key,x] of Object.entries(v))a[key]=(a[key]??0)+x
    }
  }
}
export async function run(mode,n){
  const verify=mode==='verify',p=get(input,'plan')
  eq([p.split,p.pilot],['search',pilot])
  assert.ok(['run','verify','follow'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=p.limit)
  const plan={revision,source:digest(p),split:p.split,limit:p.limit,pilot,
    rule:'Same frozen menu and order. Full parent scan charged. End suffix on monotone round or own loss bound.'}
  const unlock=verify?()=>{}:lock(root)
  let undo
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M)
    let chain=digest(plan),parent=plan.source
    const full=blank(),later=blank(),stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      if(stop())return
      while(!existsSync(join(input,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Missing paired SEARCH archive '+j)
        if(stop())return
        await wait(30000)
      }
      const s=get(input,'closed-'+j),picks=get(join(input,'map-'+j),'picks')
      const dir=join(archive,'map-'+j),seal=get(archive,'closed-'+j),t=get(dir,'ticket'),data=get(dir,'rows')
      eq([j,s.chain,s.parent,s.picks,seal.ticket,seal.rows],[s.j,parent,digest(seal),digest(picks),digest(t),digest(data)])
      const file='closed-'+j,archived=existsSync(join(root,file+'.json'))
      let rows=[]
      if(archived&&!verify)rows=get(root,file).rows
      else for(const a of picks){
        const {seat,ordered,cap}=a,step=data[seat].steps[0],b=step.y,bounds=[]
        eq([data[seat].seat,cap],[seat,2*b.actions])
        for(const trial of step.trials){
          if(stop())return
          const q=verified(dir,seal.ticket,t.m,seat,trial.arm)
          eq([q.link,q.receipt.repairs],[trial.link,0])
          bounds.push(bound(M,t.m,seat,b,trial,q.one))
        }
        const results=Object.fromEntries(methods.map(k=>[k,charge(b,step.trials,ordered[k],bounds,cap)]))
        rows.push({seat,cap,bounds,results})
      }
      eq(rows.map(t=>t.seat),picks.map(t=>t.seat))
      parent=digest(s)
      accumulate(full,rows)
      if(j>=pilot)accumulate(later,rows)
      const result={j,chain,parent,rows,full,later}
      save(root,file,result,verify||archived)
      chain=digest(result)
      if(!verify)console.log('closed',j,full.cases,full.fixed?.hit,full.fixed?.cut)
    }
    if(n===p.limit)save(root,'summary',{chain,full,later},verify)
    console.log(JSON.stringify({full,later}))
  }finally{undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?get(input,'plan').limit:1)))
}
