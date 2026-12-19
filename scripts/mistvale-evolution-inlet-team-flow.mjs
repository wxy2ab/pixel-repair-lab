// Recurrent tactics on previously unsolved seats. The exhausted-map trials
// are archived separately and never score in the fresh 72-map comparison.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {grid,home,save,get,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {summarize} from './mistvale-evolution-inlet-coverage.mjs'
import {build,plans,root as parent} from './mistvale-evolution-inlet-uncovered-team.mjs'

const revision=version([...sources('mistvale-evolution-inlet-team-flow.mjs')])
export const root=join(home,'team-flow',revision)
const snapshot='70c6ce489f79bf7f62441fc23f41bede8e0fff35ef213898faf19c53eaebb720'
const families={battery:['focus','paired'],advance:['lead','clear'],protect:['guard','support']}

export function schedule(rows,count){
  const used=new Set(),jobs=[]
  for(const t of rows){
    if(used.has(t.i))continue
    used.add(t.i)
    jobs.push(t)
  }
  const groups=Object.groupBy(jobs,t=>t.players)
  for(const k of [2,3,4])assert.ok(groups[k]?.length>=count)
  return Array.from({length:count},(_,j)=>[2,3,4].map(k=>groups[k][j])).flat()
}
function tasks(records,skip){
  const pending=new Set(records.filter(r=>!r.frontier.length).map(t=>t.i+'/'+t.seat))
  const candidates=[]
  for(let index=184;index<=210;index++){
    const stamp=get(grid,'batch-'+index),rows=get(join(grid,String(index),stamp.grid),'rows')
    assert.equal(digest(rows),stamp.hash)
    for(const {i,seat,group,players} of rows){
      if(skip.has(i)||!pending.has(i+'/'+seat)||group!=='leaders/limited/'+players)continue
      candidates.push({i,seat,index,players,grid:stamp.grid,order:digest([snapshot,i,seat])})
    }
  }
  return schedule(candidates.sort((a,b)=>a.order.localeCompare(b.order)),24)
}
// Explore both executions before scoring each family. The third trial
// rotates between the alternatives, including those with no wins so far.
export function select(history,job){
  assert.ok(history.every(t=>t.job.i!==job.i))
  const same=history.filter(t=>t.job.players===job.players)
  const ratings=Object.entries(families).map(([family,arms])=>{
    const seen=same.filter(t=>t.selection.family===family),wins=seen.filter(t=>t.hits).length
    const repeats=seen.filter(t=>t.repeated).length
    return {family,arms,n:seen.length,wins,repeats,
      value:(wins+1-.25*repeats)/(seen.length+2)+Math.sqrt(Math.log(2+same.length)/(1+seen.length))}
  })
  ratings.sort((a,b)=>a.n===0&&b.n? -1:b.n===0&&a.n?1:b.value-a.value)
  const {family,arms}=ratings[0],other=ratings.slice(1).flatMap(t=>t.arms)
  return {family,arms:[...arms,other[same.length%other.length]],ratings}
}
function merge(row,items,page){
  const original=row.attempts.map(({hash,weight,...a})=>({...a,y:row.traces.find(t=>t.hash===hash)}))
  for(const t of items){
    assert.equal(t.after.win,t.after.winner===row.seat)
    assert.deepEqual([t.i,t.seat],[row.i,row.seat])
    original.push({stream:page==='pilot'?'uncovered-team':'team-flow',page,label:t.label,link:t.link,y:t.after})
  }
  Object.assign(row,indexSeat(original))
}
function initial(){
  const src=join(home,'..','inlet-coverage',snapshot),summary=get(src,'summary'),records=get(src,'records')
  assert.deepEqual([digest(get(src,'plan')),digest(records),summarize(records)],[snapshot,summary.records,summary.stats])
  const pilot=get(parent,'plan'),end=get(parent,'summary')
  assert.ok(parent.endsWith(pilot.revision))
  assert.deepEqual([pilot.split,pilot.plans,end.n],['search',plans,pilot.jobs.length])
  let chain=digest(pilot)
  for(const [n,job] of pilot.jobs.entries()){
    const page=get(parent,'map-'+(n+1)),dir=join(parent,String(job.i)),plan=get(dir,'plan')
    const trials=page.labels.map(k=>get(dir,k))
    assert.deepEqual([page.i,plan.split,plan.map.terrain,plan.chain,page.chain,page.key,page.hash],
      [job.i,'search',job.terrain,chain,chain,digest(plan),digest(trials)])
    assert.deepEqual(trials.map(t=>[t.arm,t.seat]),Object.keys(plans).flatMap(a=>plan.seats.map(s=>[a,s])))
    for(const t of trials){
      const {one,link}=verified(dir,page.key,plan.map,t.seat,t.label)
      assert.deepEqual([link,terminal(one.data,t.seat),one.data.repairs],[t.link,t.after,[]])
    }
    for(const seat of plan.seats){
      const row=records.find(r=>r.i===job.i&&r.seat===seat)
      assert.equal(row.frontier.length,0)
      merge(row,trials.filter(t=>t.seat===seat),'pilot')
    }
    chain=digest(page)
  }
  assert.equal(chain,end.chain)
  const jobs=tasks(records,new Set(pilot.jobs.map(t=>t.i)))
  const spec={revision,snapshot,split:'search',pilot:chain,usage:'offline-only',families,jobs}
  return {records,spec}
}
function archive(dir,records,chain,verify){
  const pending=records.filter(t=>!t.frontier.length).map(t=>[t.i,t.seat])
  const summary={chain,stats:summarize(records),records:digest(records),pending:digest(pending)}
  for(const [name,x] of Object.entries({records,pending,summary}))save(dir,name,x,verify)
  return summary
}
export async function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>=0&&limit<=72&&['run','verify','follow'].includes(mode))
  const verify=mode==='verify',done=verify?()=>{}:lock(root)
  let mask,undo
  try{
    while(mode==='follow'&&!existsSync(join(parent,'summary.json'))&&alive(parent))await wait(10000)
    const {spec,records}=initial(),history=[]
    save(root,'plan',spec,verify)
    let chain=digest(spec)
    const start=archive(join(root,'pilot'),records,chain,verify)
    console.log(JSON.stringify({revision,stats:start.stats}))
    if(!limit)return
    const M=native()
    undo=installKnownForts(M)
    mask=protectedView(M)
    const stats={maps:0,attempts:0,novel:0,pair:0,rescued:0}
    for(const job of spec.jobs.slice(0,limit)){
      const {i,seat,index}=job,name='visit-'+(history.length+1),dir=join(root,String(i))
      const row=records.find(t=>t.i===i&&t.seat===seat)
      assert.equal(row.frontier.length,0)
      const selection=select(history,job),plan={chain,job,selection,split:'search'}
      const key=digest(plan),closed=existsSync(join(root,name+'.json'))
      save(dir,'plan',plan,verify||closed)
      const [stage]=stages(index,index),map=stage.plan.maps.find(t=>t.i===i)
      assert.deepEqual([stage.grid,map.players],[job.grid,job.players])
      const trials=[]
      for(const arm of selection.arms){
        const driver=build(plans[arm])
        const {one,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify||closed,verify)
        const after=terminal(one.data,seat)
        for(const o of one.orders[seat])assert.deepEqual(one.data.trace[o.offset],[seat,o.round,o.action])
        if(after.win&&!closed&&!verify)runOne(M,mask,map,seat,arm,dir,key,driver,true,true)
        trials.push({i,seat,arm,label:arm,after,link})
      }
      const prior=row.traces.length
      merge(row,trials,name)
      const hits=trials.slice(0,2).some(t=>t.after.win),repeated=trials[0].after.hash===trials[1].after.hash
      history.push({job,selection,hits,repeated})
      stats.maps++
      stats.attempts+=trials.length
      stats.novel+=row.traces.length-prior
      stats.pair+=Number(hits)
      stats.rescued+=Number(row.rescued)
      const page={job,chain,key,trials,row,stats}
      save(root,name,page,verify||closed)
      chain=digest(page)
      console.log(JSON.stringify({name,i,seat,family:selection.family,stats}))
    }
    if(limit===spec.jobs.length)archive(join(root,'complete'),records,chain,verify)
  }finally{mask?.close();undo?.();done()}
}
if(import.meta.main)await run(Number(process.argv[2]??72),process.argv[3]?.slice(2)??'run')
