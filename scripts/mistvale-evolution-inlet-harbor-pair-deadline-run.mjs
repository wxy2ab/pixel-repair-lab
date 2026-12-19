// Tune only on calibration SEARCH batches. The checkpoint model is
// frozen. Its interrupt policy adapts using older *paid* searches.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,save,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {panel} from './mistvale-evolution-inlet-shoal-fit.mjs'
import {controls} from './mistvale-evolution-inlet-shoal-study.mjs'
import {family,improves,search} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {playback} from './mistvale-evolution-inlet-shoal-learn.mjs'
import {root as raw} from './mistvale-evolution-inlet-shoal-series.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
import {fit,execute} from './mistvale-evolution-inlet-harbor-pair-deadline.mjs'
const revision=version([...sources('mistvale-evolution-inlet-harbor-pair-deadline-run.mjs')])
export const root=join(home,'harbor-pair-deadline',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
const rules={extend:{keep:true,reorder:true,cut:.25},time:{cut:.25},active:{cut:.6},
  cost:{reorder:true,cut:.25},strict:{reorder:true,cut:.6},full:{reorder:true,cut:0}}
const sum=(ts,f)=>ts.reduce((s,t)=>s+f(t),0)
const entry=(t,k)=>t.scores[k]
function exercise(data,control,model,gates){
  return data.map(t=>{
    const {i,seat,c,terrain}=t,b=t.results.base,ref=t.paths.base,won=+b.win
    const prior=search(control.old,c,b,ref,control.rule,playback(t))
    const calls={old:{...prior,best:prior.hit?[prior.hit]:[]}}
    for(const [k,r] of Object.entries(rules))calls[k]=execute(control,model,c,b,ref,r,playback(t))
    if(prior.hit)eq(calls.extend.log.slice(0,prior.log.length),prior.log)
    eq(calls.extend.hit,prior.hit)
    const scores={}
    for(const [k,a] of Object.entries(calls)){
      eq(a.spent,sum(a.log,v=>v.paid))
      assert.ok(a.spent<=2*b.actions)
      eq(a.best,a.log.filter(v=>v.reason==='hit').map(v=>v.k))
      eq(new Set(a.log.map(v=>v.k)).size,a.log.length)
      let champion=b
      for(const name of a.best){
        const y=t.results[name]
        assert.ok(improves(champion,y))
        eq(y.actions,a.log.find(v=>v.k===name).paid)
        champion=y
      }
      scores[k]={hit:+!!a.hit,again:Math.max(0,a.best.length-1),cost:a.spent/b.actions,
        rounds:champion.win&&b.win?b.rounds-champion.rounds:0,
        losses:champion.win&&b.win?b.losses-champion.losses:0}
    }
    if(gates)scores.auto=scores[gates[won]]
    return {i,seat,terrain,f:family(c),cap:2*b.actions,won,calls,scores}
  })
}
export function choose(data){
  return [0,1].map(won=>{
    const part=data.filter(t=>t.won===won)
    let best='extend',high=0
    for(const key of Object.keys(rules)){
      const diff=part.map(t=>{
        const a=entry(t,key),b=entry(t,'extend')
        return a.hit-b.hit+.22*(a.again-b.again)-.035*(a.cost-b.cost)
      })
      const score=sum(diff,t=>t)-.7*Math.sqrt(sum(diff,t=>t*t))
      if(score>high){best=key;high=score}
    }
    return best
  })
}
export function metrics(rows,withInterval=false){
  const scores={}
  for(const k of Object.keys(rows[0].scores)){
    const f=g=>sum(rows,t=>g(t.scores[k],t))
    scores[k]={hits:f(a=>a.hit),rescued:f((a,t)=>a.hit*(1-t.won)),again:f(a=>a.again),
      roundsSaved:f(a=>a.rounds),lossesSaved:f(a=>a.losses),
      paid:sum(rows,t=>t.calls[k==='auto'?t.choice:k].spent)}
  }
  const out={n:rows.length,cap:sum(rows,t=>t.cap),scores}
  if(withInterval){
    const games=rows.map(({i,seat,scores})=>({i,seat,routes:{old:'old',auto:'auto'},
      results:{old:{win:!!scores.old.hit,timeout:false},auto:{win:!!scores.auto.hit,timeout:false}}}))
    out.pair=compare(games,'auto','old').all
  }
  return out
}
function assign(rows,gates){
  for(const t of rows)t.choice=gates[t.won]
  return rows
}
export async function run(mode){
  const verify=mode==='verify'
  assert.ok(verify||mode==='follow'||mode==='run')
  const unlock=verify?()=>{}:lock(root)
  try{
    console.log(root)
    const bank=inputs(),control=controls(),train=panel(184,200),cal=panel(201,204)
    const plan={revision,split:'search',controls:digest(control),train:digest(train),cal:digest(cal),
      queue:bank.queue.map(t=>t.i),provenance:bank.provenance,rules,
      protocol:'Maximum 2x all-side reference commands per seat. Strict Pareto after victory. A completed reference is an offline input only.'}
    save(root,'plan',plan,verify)
    const trained=has(root,'seed')
    const model=trained&&!verify?get(root,'model'):fit(train,control.old)
    const sample=exercise(cal,control,model,null),gates=choose(sample)
    const seed={plan:digest(plan),model:digest(model),gates,summary:metrics(sample)}
    save(root,'model',model,trained||verify)
    save(root,'seed',seed,trained||verify)
    const diagnostic=panel(205,210)
    const diag=assign(exercise(diagnostic,control,model,gates),gates)
    save(root,'diagnostic-rows',diag,verify)
    save(root,'diagnostic',{seed:digest(seed),rows:digest(diag),...metrics(diag,true)},verify)
    console.log('calibrated',gates)
    const seen=new Set([...train,...cal,...diagnostic].map(t=>t.terrain))
    eq(seen.size,972)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const phases={forward:[],historical:[]},past=[]
    let parent=digest(seed),chain=digest(seed)
    async function settle(b){
      while(!has(raw,'closed-'+b)){
        if(stop()||mode==='run')return false
        assert.ok(!verify&&alive(raw),'Resume shoal-series')
        await wait(20000)
      }
      const dir=join(root,'block-'+b),ticket=get(root,'ticket-'+b)
      const page=get(raw,'closed-'+b),t=packed(join(raw,'block-'+b,'tapes.json.gz'))
      eq([page.b,page.tapes,t.ids,t.rows.length],[b,digest(t),ticket.ids,108])
      eq([...new Set(t.rows.map(t=>t.i))],t.ids)
      for(const [terrain,seats] of Map.groupBy(t.rows,t=>t.terrain)){
        assert.ok(!seen.has(terrain));seen.add(terrain)
        eq(seats.map(t=>t.seat).sort(),Array.from({length:seats[0].c.n},(_,k)=>k))
      }
      const rows=assign(exercise(t.rows,control,model,ticket.gates),ticket.gates)
      phases[ticket.phase].push(...rows)
      const key='closed-'+b,closed=verify||has(root,key)
      const seal={b,chain,ticket:digest(ticket),source:page.tapes,hash:digest(rows),
        phase:ticket.phase,now:metrics(rows),all:metrics(phases[ticket.phase],true)}
      save(dir,'rows',rows,closed);save(root,key,seal,closed)
      chain=digest(seal);past.push(rows)
      console.log('closed',b,ticket.phase,ticket.gates)
      return true
    }
    for(let b=1;b<=30;b++){
      if(stop())return
      eq(past.length,Math.max(0,b-2))
      const label='ticket-'+b,d=join(root,'block-'+b),check=verify||has(root,label),from=(b-1)*36
      const decision={b,chain,parent,last:past.length,ids:plan.queue.slice(from,from+36),
        gates:choose(sample.concat(past.slice(-6).flat()))}
      save(d,'commit',decision,check)
      const phase=check?get(root,label).phase:bank.started(from)?'historical':'forward'
      assert.ok(Object.hasOwn(phases,phase))
      const ticket={...decision,phase}
      save(root,label,ticket,check)
      parent=digest(ticket)
      if(b>1&&!await settle(b-1))return
    }
    if(!await settle(30))return
    const report={parent,chain}
    for(const [k,rs] of Object.entries(phases))if(rs.length)report[k]=metrics(rs,true)
    save(root,'summary',report,verify)
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
