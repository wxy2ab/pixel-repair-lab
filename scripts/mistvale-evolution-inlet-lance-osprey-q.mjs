// Same full decision history, new future combat stream. Fixed Shoal
// continuations, one intervention and its complete order chain. Never
// expose the counterfactual stream to a player. SEARCH diagnostics only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {runtime,release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {launch} from './mistvale-evolution-inlet-shoal-web-policy.mjs'
import {root as school} from './mistvale-evolution-inlet-lance-osprey-burst-school.mjs'
import {root as trials} from './mistvale-evolution-inlet-lance-osprey-burst-trial.mjs'
import {driver} from './mistvale-evolution-inlet-lance-osprey-burst-live.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-q.mjs')].sort())
export const root=join(home,'lance-osprey-q',revision)
export const plan={revision,release,split:'search',cases:[[94,2,'mist'],[102,1,'vigor']],
  rule:'Two historical reversals, selected after seeing outcomes. Replicate original separately. Replay prefix then vary RNG immediately before the first differing command. Win=1, all other results=0.'}
export const stream=(j,k,i)=>Number.parseInt(digest(['osprey-q-v1',j,k,i]).slice(0,8),16)
export function summarize(rows){
  const n=rows.length
  assert.ok(n)
  const count=fn=>rows.filter(fn).length
  const base=count(r=>r.base.win),branch=count(r=>r.branch.win)
  const gain=count(r=>!r.base.win&&r.branch.win),lost=count(r=>r.base.win&&!r.branch.win)
  eq(branch-base,gain-lost)
  return {n,base,branch,gain,lost,both:branch-gain,neither:n-base-gain,
    q0:base/n,q1:branch/n,delta:(branch-base)/n,timeouts:count(r=>r.base.timeout||r.branch.timeout)}
}
function check(rt,m,ref,seat,offer,sample,rng,replace){
  const {trace,pre,result,hash}=sample,g=open(m.config)
  try{
    eq(trace.slice(0,offer.i),ref.data.trace.slice(0,offer.i))
    const actions=replace?offer.actions:[{kind:'end'}]
    eq(trace.slice(offer.i,offer.i+actions.length),actions.map(a=>[seat,offer.r,a]))
    if(replace)eq(trace[offer.i+actions.length],[seat,offer.r,{kind:'end'}])
    eq(g.s.rng=g.s.rng>>>0,ref.data.combat)
    eq(digest(rt.M.mapOf(g.view()).tiles),m.terrain)
    let orphan=false
    for(const [i,[k,r,a]] of trace.entries()){
      eq([g.side,g.s.round,g.s.phase],[k,r,'playing'])
      if(!i||trace[i-1][0]!==k||trace[i-1][1]!==r)orphan=false
      if(!orphan&&!g.s.units.some(u=>u.type==='leader'&&!u.side)){
        g.remnantTurns[k]++;orphan=true
      }
      if(i===offer.i){
        eq(g.s.rng,pre)
        if(rng!==null)g.s.rng=rng
      }
      assert.ok(g.act(a))
    }
    eq(g.result(),result)
    return terminal({trace,result,hash},seat)
  }finally{g.dispose()}
}
function roll({M,weights,mask},m,seat,arm,net,offer,rng){
  const g=open(m.config)
  try{
    const trace=[],view=g.view,group=domain(m.config)
    g.s.rng=g.s.rng>>>0
    g.view=()=>{const v=view();v.config.seed=0;return v}
    let pre=null
    const players=m.seats.map(k=>{
      const policy={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,policy)
      const ctx={fallback:base,notify:e=>assert.ok(e.action)}
      const build=(...args)=>launch(...args,weights,group)
      const start=(k===seat&&arm?driver(build,{mode:arm,net}):build)(M,ctx,base,()=>{})
      return mask.wrap(checked(M,ctx,start,()=>assert.fail('Order repair')))
    })
    const result=play(g,players,undefined,(v,k,a)=>{
      eq([v.seat,v.side,v.config.seed],[k,0,0])
      if(trace.length===offer.i){
        eq([k,v.round],[seat,offer.r])
        pre=g.s.rng
        if(rng!==null)g.s.rng=rng
      }
      trace.push([k,v.round,a])
    })
    assert.notEqual(pre,null)
    eq(digest(weights),release)
    return {trace,result,pre,hash:traceHash(trace)}
  }finally{g.dispose()}
}
export function run(mode,n){
  const verify=mode==='verify'
  assert.ok((verify||mode==='run')&&Number.isInteger(n)&&n>0&&n<=256)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const model=get(school,'model'),{net}=model
    const header={plan,model:digest(model)}
    save(root,'plan',header,verify);console.log(root)
    const cases=plan.cases.map(([j,seat,k])=>{
      const src=source(j),ref=control(src),entry=get(trials,'closed-'+j),row=entry.rows[seat]
      eq([ref.data.hash,row.b.win,row.ys[k].win],[row.b.hash,false,true])
      return {j,seat,k,m:src.m,ref,row,offer:row.offers[k],link:row.runs[k].link,rows:[]}
    })
    rt=runtime()
    let chain=digest(header)
    for(let i=0;i<=n;i++){
      for(const {j,k,seat,m,ref,offer,row,link,rows} of cases){
        if(!verify&&existsSync(join(root,'STOP')))return
        const rng=i?stream(j,seat,i):null
        const result={j,k,seat,i,rng,link,chain}
        let pre
        for(const name of ['base','branch']){
          const id=j+'-'+i+'-'+name,branch=name==='branch',arm=branch?k:null
          const done=existsSync(join(root,id+'.json'))
          if(verify)assert.ok(done)
          const sample=done?get(root,id).sample:roll(rt,m,seat,arm,net,offer,rng)
          const y=check(rt,m,ref,seat,offer,sample,rng,branch)
          if(!i)eq(y,branch?row.ys[k]:row.b)
          else assert.notEqual(rng,sample.pre)
          if(branch)eq(sample.pre,pre)
          pre=sample.pre
          const tag={j,k,seat,i,name,rng,link,chain,hash:digest(sample),sample}
          save(root,id,tag,done||verify)
          result[name]=y
        }
        save(root,j+'-'+i,result,verify)
        chain=digest(result)
        if(i)rows.push(result)
        console.log('pair',j,i,+result.base.win,+result.branch.win,result.base.rounds,result.branch.rounds)
      }
    }
    const report={n,chain,cases:cases.map(({j,k,seat,rows,offer})=>({j,k,seat,offer,...summarize(rows)}))}
    save(root,'through-'+n,report,verify)
    console.log(JSON.stringify(report))
    return report
  }finally{rt?.close();unlock()}
}
if(import.meta.main)run(process.argv[2]?.slice(2),Number(process.argv[3]))
