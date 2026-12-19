// New combat streams on one preselected training witness. All other
// initial state and all opponents match across the four fully replayed arms.
import assert from 'node:assert/strict'
import {compileFunction} from 'node:vm'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {initial} from './mistvale-evolution-duty-tandem-check.mjs'
import {offsetCombat} from './mistvale-evolution-duty-flank-check.mjs'
import {trials} from './mistvale-evolution-vigil-angle-games.mjs'
import {vigil} from './mistvale-evolution-vigil-policy.mjs'
import {hold} from './mistvale-evolution-vigil-hold.mjs'
import {angle} from './mistvale-evolution-vigil-angle.mjs'

const bind=compileFunction('return ('+match.toString()+')',
  ['open','play','digest','assert','adaptiveDriver','traceHash'])
const arms={base:(M,c)=>c.fallback,vigil,hold,angle}
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',
  ...['duty-flank-check','duty-tandem-check','rendezvous-play','adaptive-driver']
    .map(n=>'mistvale-evolution-'+n+'.mjs')])
function create(config,origin,stream){
  const g=open(config)
  try{
    assert.deepEqual(initial(g.s),origin)
    g.s.rng=offsetCombat(origin.combat,stream)
    assert.deepEqual(initial(g.s),{...origin,combat:g.s.rng})
    return g
  }catch(e){g.dispose();throw e}
}
function simulate(M,proof,origin,stream,arm){
  const run=bind(config=>create(config,origin,stream),play,digest,assert,adaptiveDriver,traceHash)
  return run(M,proof,c=>arms[arm](M,{...c,fallback:v=>c.fallback(v,()=>0)}))
}
function observations(M,proof,origin,stream,data){
  const {seat,config}=proof.row
  const g=create(config,origin,stream),seen=new Set(),shots=[]
  const point=u=>({id:u.id,type:u.type,x:u.x,y:u.y,z:u.z??0})
  try{
    const lord=g.s.units.find(u=>u.side===seat&&u.type==='leader').id
    const posts=[]
    for(const [i,[k,r,a]] of data.trace.entries()){
      assert.equal(k,g.side)
      assert.equal(r,g.s.round)
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      const units=g.s.units,target=units.find(u=>u.id===lord)
      if(k===seat&&a.kind==='end'&&target){
        const guards=units.filter(t=>!t.side&&M.distance(t,target)===1&&['line','armor'].includes(M.formation(t)))
        posts.push({round:r,chief:point(target),guards:guards.map(point)})
      }
      const hit=k!==seat&&a.kind==='attack'&&a.target===lord
      if(hit){
        const actor=units.find(t=>t.id===a.id),profile=M.preview(g.s,a.id,lord,a.attack).attacker
        shots.push({offset:i,round:r,origin:point(actor),before:target.hp,damage:profile.damage,
          screen:units.filter(u=>M.canScreen(actor,target,u)).map(t=>t.id),tactics:profile.tactics})
      }
      g.act(a)
      if(hit)shots.at(-1).after=target.hp
    }
    assert.deepEqual(g.result(),data.result)
    const edits=data.events.filter(e=>e.protection).map(e=>{
      const {phase,before,after,saved}=e.protection
      assert.ok(before.total>after.total)
      return {round:e.round,action:e.action,phase,saved}
    })
    return {posts,shots,edits}
  }finally{g.dispose()}
}
export function inspect({verify=false,repeat=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=trials.setup('hard','vigil-angle')
  const job=db.jobs.find(t=>t.id==='4-24'),{proof}=job
  const g=open(proof.row.config)
  let origin
  try{origin=initial(g.s)}finally{g.dispose()}
  assert.equal(origin.combat,job.base.combat)
  const plan={revision,book:db.key,proof:digest(proof),origin,streams:[1,2,3],arms:Object.keys(arms)}
  const key=digest(plan),dir=join(trials.dir,'sensitivity',job.id,key)
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  const M=runtime(),restore=installKnownForts(M)
  try{
    write(dir,'plan',plan,locked)
    const rows=[]
    for(const stream of plan.streams){
      let base
      const results={}
      for(const arm of plan.arms){
        const file=join(dir,'games',stream+'-'+arm+'.json.gz'),input=digest([key,stream,arm])
        if(!existsSync(file)){
          assert.ok(!locked)
          const data=simulate(M,proof,origin,stream,arm)
          compress(file,{data,link:digest([input,data])})
        }
        const {data,link}=packed(file)
        assert.equal(link,digest([input,data]))
        assert.equal(data.terrain,job.base.terrain)
        assert.equal(data.combat,offsetCombat(origin.combat,stream))
        if(arm==='base')base=data
        const result=check({proof,base},data)
        if(repeat&&result.win)assert.equal(digest(simulate(M,proof,origin,stream,arm)),digest(data))
        results[arm]={link,result,...observations(M,proof,origin,stream,data)}
      }
      rows.push({stream,results})
    }
    const stats=Object.fromEntries(plan.arms.map(arm=>[arm,{
      wins:rows.filter(r=>r.results[arm].result.win).map(r=>r.stream),
      changes:rows.filter(r=>r.results[arm].result.hash!==r.results.base.result.hash).length,
      directional:rows.map(r=>r.results[arm].edits.length),
      firstContact:rows.map(r=>r.results[arm].shots[0]?.round??null)
    }]))
    const summary={key,hash:digest(rows),stats}
    write(dir,'rows',rows,locked)
    write(dir,'summary',summary,locked)
    console.log(dir)
    console.log(JSON.stringify(stats))
    return {rows,dir,summary}
  }finally{restore()}
}
if(import.meta.main)inspect(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
