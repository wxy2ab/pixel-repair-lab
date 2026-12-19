// One six-map batch in quarantine. Commit the live and search heads
// before opening the next outcomes. Keep the pilot out of forward scores.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,digest,get,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {setup,root as source,read,has} from './mistvale-evolution-inlet-jetty-series.mjs'
import {train,exercise,encoded} from './mistvale-evolution-inlet-jetty-learn.mjs'
import {totals} from './mistvale-evolution-inlet-shoal-learn.mjs'
import {meter} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {root as raw} from './mistvale-evolution-inlet-shoal-series.mjs'
import {controls} from './mistvale-evolution-inlet-shoal-study.mjs'
import {read as board} from './mistvale-evolution-inlet-shoal-board-stream.mjs'
import {read as matrix} from './mistvale-evolution-inlet-harbor-field.mjs'
import {specs} from './mistvale-evolution-inlet-harbor-pair-study.mjs'
const revision=version([...sources('mistvale-evolution-inlet-jetty-flow.mjs')])
export const root=join(home,'jetty-flow',revision)
const eq=assert.deepEqual
const id=t=>t.i+'/'+t.seat
function archive(plan){
  const bank=new Map(),keys=[]
  for(let b=1;b<=6;b++){
    const tracks=packed(join(raw,'block-'+b,'tapes.json.gz'))
    eq(digest(tracks),get(raw,'closed-'+b).tapes)
    const x=board(b),m=matrix(b)
    keys.push(digest([tracks,x,m]))
    for(const [j,t] of tracks.rows.entries()){
      eq([id(x[j]),id(m[j]),!!m[j].x],[id(t),id(t),!!x[j].x])
      bank.set(id(t),{...t,x:x[j].x,m:m[j].x})
    }
  }
  eq([bank.size,plan.tasks.every(t=>bank.has(id(t)))],[648,true])
  return {bank,keys}
}
function merge(key,m,t,row){
  const results={...t.results},paths={...t.paths}
  eq([id(row),row.terrain,row.results.base],[id(t),t.terrain,t.results.base])
  for(const [k,y] of Object.entries(row.results)){
    if(k==='base')continue
    const a=encoded(k)
    assert.ok(!Object.hasOwn(results,a))
    const {one,link}=verified(source,key,m,t.seat,k),d=one.data
    eq([link,terminal(d,t.seat),d.repairs,d.combat],[row.links[k],y,[],row.combat])
    const capture=meter(),frames=[]
    for(const [j,[seat,r,cmd]] of d.trace.entries()){
      if(seat!==t.seat)continue
      const f=capture(j+1,r,cmd)
      if(f&&f.spent<d.trace.length)frames.push(f)
    }
    results[a]=y;paths[a]=frames
  }
  return {...t,results,paths,empty:row.empty}
}
function compact(t){
  const {i,seat,terrain,empty,routes,calls,results}=t
  return {i,seat,terrain,empty,routes,calls,results}
}
export function score(rows){
  const stats=totals(rows),empty=rows.filter(t=>t.empty)
  stats.empty=empty.length
  for(const [k,v] of Object.entries(stats.search))v.new=empty.filter(t=>!!t.calls[k].hit).length
  for(const [k,v] of Object.entries(stats.live))v.new=empty.filter(t=>t.results[t.routes[k]].win).length
  return stats
}
export async function run(mode){
  const verify=mode==='verify'
  assert.ok(verify||mode==='follow'||mode==='run')
  const unlock=verify?()=>{}:lock(root)
  try{
    console.log(root)
    const {plan:p,key}=setup()
    eq(key,digest(get(source,'plan')))
    const {bank,keys}=archive(p),control=controls(),names=specs().matrix
    const plan={revision,source:key,split:'search',keys,controls:digest(control),names,
      protocol:'Train to page b-2. Freeze before reading outcomes. Pilot and started pages separate. 2x commands per arm portfolio.'}
    save(root,'plan',plan,verify)
    const maps=new Map(p.maps.map(m=>[m.i,m]))
    const past=[],byPhase={pilot:[],historical:[],forward:[]}
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan),parent=chain
    async function settle(b){
      const d=join(root,'block-'+b),ticket=get(root,'ticket-'+b),model=get(d,'model')
      eq(ticket.model,digest(model))
      const ready=()=>Array.from({length:18},(_,j)=>has(source,'done-'+(b*18+j))).every(Boolean)
      while(!ready()){
        if(mode==='run'||stop())return false
        assert.ok(!verify&&alive(source),'Resume jetty-series')
        await wait(12000)
      }
      const data=Array.from({length:18},(_,j)=>read(p,key,b*18+j))
      eq(new Set(data.map(t=>t.i)),new Set(p.batches[b]))
      const rows=data.map(r=>exercise(model,control,merge(key,maps.get(r.i),bank.get(id(r)),r)))
      const archive=rows.map(compact),label='closed-'+b,check=verify||has(root,label)
      const phase=ticket.phase
      byPhase[phase].push(...archive)
      const receipt={b,phase,chain,ticket:digest(ticket),source:digest(data),rows:digest(archive),
        now:score(archive),all:score(byPhase[phase])}
      save(d,'rows',archive,check)
      save(root,label,receipt,check)
      past.push(rows)
      chain=digest(receipt)
      console.log('closed',b,phase,receipt.now.live.auto.win,receipt.now.search.auto.hit)
      return true
    }
    for(let b=0;b<p.batches.length;b++){
      if(stop())return
      const d=join(root,'block-'+b),label='ticket-'+b,check=verify||has(root,label)
      eq(past.length,Math.max(0,b-1))
      const model=train(past,names)
      const commit={b,source:key,chain,parent,pages:past.length,ids:p.batches[b],model:digest(model),
        player:model.live.player,planner:model.planner,feedback:model.feedback}
      save(d,'model',model,check);save(d,'commit',commit,check)
      const started=()=>p.tasks.slice(b*18,b*18+18).some(({i,seat})=>p.actions.slice(1).some(a=>
        existsSync(path(source,maps.get(i),seat,a))))
      const phase=check?get(root,label).phase:b===0?'pilot':started()?'historical':'forward'
      assert.ok(Object.hasOwn(byPhase,phase))
      const ticket={...commit,phase}
      save(root,label,ticket,check)
      parent=digest(ticket)
      console.log('committed',b,phase,model.n)
      if(b&&!await settle(b-1))return
    }
    if(!await settle(p.batches.length-1))return
    const final={parent,chain}
    for(const [k,rows] of Object.entries(byPhase))if(rows.length)final[k]=score(rows)
    save(root,'summary',final,verify)
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
