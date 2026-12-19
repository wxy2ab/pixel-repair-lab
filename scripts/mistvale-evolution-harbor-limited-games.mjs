// Three deployments of one economy and timed coordinated assault policy.
// Freeze memberships and parameters before generating any candidate outcome.
import assert from 'node:assert/strict'
import {isDeepStrictEqual,parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,environment,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {design,get,baseline} from './mistvale-evolution-pivot-source.mjs'
import {frames} from './mistvale-evolution-truce-frames.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {schedule} from './mistvale-evolution-harbor-hard-policy.mjs'
import {probe,id} from './mistvale-evolution-harbor-hard-games.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['harbor-hard-games','harbor-hard-policy','toll-hard-quarry',
  'truce-play','council-games','truce-frames','concert-hard-wind','rally-field-policy','truce-hard-wing',
  'outrider-wing','sequence-volley','detach-hard-planner','rendezvous-play','pivot-source','fork-source',
  'known-forts','fork-play','sentry-atlas','beacon-orders','campaign-stats','relief-mask']
  .map(f=>'mistvale-evolution-'+f+'.mjs')])
const tag='harbor-limited/'+revision
export const names=Object.freeze(['direct','inward','outward'])
export const indices=Object.freeze([33,34,35,36,37,38])
export function variant(town,players,name){
  assert.ok(Number.isInteger(town)&&town>=1&&town<=4&&[2,3,4].includes(players)&&names.includes(name))
  const layout=schedule({town},players,4)
  const flank=[0,-1,1][names.indexOf(name)]
  const standoff=layout.standoff+flank*3
  return {...layout,flank,axis:-flank,standoff,wall:standoff-2}
}

// Never inspect a terminal score for map selection. Alternate between
// strict (one order) and modest (two to four orders) limits in each stratum.
export function select(choices,index,players){
  assert.ok(indices.includes(index)&&[2,3,4].includes(players))
  const strict=(index+players)%2===1
  const matches=choices.filter(t=>t.index===index&&t.players===players&&t.town>0&&(t.town===1)===strict)
  assert.ok(matches.length>0)
  return matches.toSorted((a,b)=>a.terrain.localeCompare(b.terrain))[0]
}
export function setup(){
  const f=frames(),source=new Map(f.rows.map(t=>[id(t),t.frames[0].p]))
  const tasks=[],parents=[]
  for(const index of indices){
    const db=design(index)
    parents.push(db.key)
    const maps=db.tasks.filter(t=>!t.seat).map(({i,terrain,players})=>({
      index,i,terrain,players,town:source.get(i+'/0').town
    }))
    for(const players of [2,3,4]){
      const board=select(maps,index,players)
      const seats=db.tasks.filter(t=>t.i===board.i)
      assert.deepEqual(seats.map(t=>t.seat),Array.from({length:players},(_,j)=>j))
      for(const t of seats){
        const {town,fog}=source.get(id(t))
        assert.deepEqual([town,t.terrain],[board.town,board.terrain])
        const options=Object.fromEntries(names.map(name=>[name,variant(town,players,name)]))
        tasks.push({t,town,fog,options})
      }
    }
  }
  assert.equal(tasks.length,54)
  assert.equal(new Set(tasks.map(job=>job.t.terrain)).size,18)
  const plan={revision,engine:environment(),parents,frames:f.key,intent:frozen().seal.key,
    split:'search',opponent:'v1312',rule:'Each index and player count, lowest terrain hash under alternating 1 vs 2-4 order cap. All seats. All three arms.',tasks}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/harbor-limited',key)
  return {plan,key,dir}
}

export function first(base,alt,seat,start){
  const j=alt.findIndex((t,k)=>!isDeepStrictEqual(t,base[k]))
  if(j<0){assert.deepEqual(base,alt);return null}
  const [k,r,before]=base[j],[actor,round,after]=alt[j]
  assert.deepEqual([k,r,actor],[seat,round,seat])
  assert.ok(round>=start)
  return {offset:j,round,before,after}
}
export function detail(data,seat,q,log=[]){
  const own=data.trace.filter(([k])=>k===seat)
  const launch=own.filter(([,r])=>r===q.launch)
  const wind=([,,a])=>a.kind==='use'&&a.item==='tailwind'
  const attacks=launch.filter(([,,a])=>a.kind==='attack')
  const orders=own.filter(([,r,a])=>r<q.launch&&a.kind==='economy')
  return {launch:q.launch,reached:!!launch.length,wind:launch.filter(wind).length,totalWind:own.filter(wind).length,
    plannedWind:log.filter(t=>t.round===q.launch&&t.reason==='wind').length,
    strikes:attacks.length,shooters:new Set(attacks.map(([,,a])=>a.id)).size,
    craft:orders.filter(([,,a])=>a.op==='craft'&&a.type==='tailwind').length,
    moves:own.filter(([,r,a])=>r<q.launch&&a.kind==='move').length,
    supply:digest(orders),last:own.at(-1)?.[1]??0}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify,repeat,arm,q,town})=>{
    const src=fetch(t),old=baseline(t,src).data,{i,seat}=t
    const {proof}=src
    assert.deepEqual([proof.row.split,proof.row.rival,proof.row.config.townLimits.actions],['search','v1312',town])
    const file=join(dir,arm,i+'-'+seat+'.json.gz')
    const request=digest([key,t,proof,src.env.config.policy,arm,q])
    const run=()=>probe(M,src,intent,q)
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=run()
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:current,game,link}=packed(file)
    assert.equal(current,request)
    assert.equal(link,digest([request,game]))
    const {data,log,repairs}=game
    assert.deepEqual([data.terrain,data.combat],[t.terrain,old.combat])
    const events=data.events.filter(e=>e.stage==='harbor-hard')
    assert.deepEqual(events.map(({offset,...e})=>e),log)
    for(const e of events){
      assert.ok(e.round>=q.start&&e.round<q.start+q.span)
      assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
    }
    const score=terminal(data,seat),diff=first(old.trace,data.trace,seat,q.start)
    assert.equal(!!diff,score.hash!==t.source.hash)
    if(arm===names[0])scan({proof,base:{...old,win:t.source.win}},undefined,[])
    const wins=score.win?[evidence(t,proof,'limited-'+arm,file,link,data,score)]:[]
    if(!score.win)scan({proof,base:{...data,win:false}},undefined,[])
    if(repeat)assert.deepEqual(run(),game)
    return {arm,score,wins,request,link,first:diff,repairs:repairs.length,edits:events.length,
      effect:detail(data,seat,q,log),anchor:detail(old,seat,q)}
  })
}

export function gather(tasks,games,dir){
  assert.equal(games.length,tasks.length*names.length)
  return tasks.map(({t,town,fog,options},k)=>{
    const {i,index,seat,terrain,players}=t
    const alts=games.slice(k*3,k*3+3)
    assert.deepEqual(alts.map(v=>v.arm),names)
    const trials={},results={base:t.source},wins=[],traces={},differences={}
    for(const {arm,score,wins:ws,anchor,...facts} of alts){
      assert.deepEqual(anchor,alts[0].anchor)
      trials[arm]={...facts,choice:{q:options[arm]}}
      results[arm]=score
      wins.push(...ws)
      traces[arm]=packed(join(dir,arm,i+'-'+seat+'.json.gz')).game.data.trace
    }
    for(const [a,b] of [['direct','inward'],['direct','outward'],['inward','outward']])
      differences[a+'-'+b]=first(traces[a],traces[b],seat,options[a].start)
    return {i,index,seat,terrain,players,town,fog,trials,results,wins,anchor:alts[0].anchor,differences}
  })
}
export function summarize(rows){
  const wins=t=>names.filter(a=>t.results[a].win).length
  const distinct=t=>new Set(names.map(a=>t.results[a].hash)).size
  const frequency=(f,start)=>Array.from({length:4-start},(_,k)=>rows.filter(t=>f(t)===k+start).length)
  const count=f=>rows.filter(f).length
  const effect=Object.fromEntries(['base',...names].map(a=>{
    const e=t=>a==='base'?t.anchor:t.trials[a].effect
    return [a,{win:count(t=>t.results[a].win),reached:count(t=>e(t).reached),
      crafted:count(t=>!!e(t).craft),wind:count(t=>!!e(t).wind),ordered:count(t=>!!e(t).plannedWind),
      hits:count(t=>!!e(t).strikes),multiple:count(t=>e(t).shooters>=2),
      windWins:count(t=>!!e(t).wind&&t.results[a].win),
      repairs:a==='base'?null:count(t=>t.trials[a].repairs>0),
      delta:a==='base'?null:count(t=>!!t.trials[a].first)}]
  }))
  return {n:rows.length,frequency:frequency(wins,0),distinct:frequency(distinct,1),effect,
    original:count(t=>t.results.base.win),acquired:count(t=>!t.results.base.win&&wins(t)>0),
    lostAll:count(t=>t.results.base.win&&!wins(t)),any:count(t=>wins(t)>0),
    retained:count(t=>t.results.base.win||wins(t)>0),play:report(rows,['base',...names]).all}
}
export function book(n=6){
  assert.ok(Number.isInteger(n)&&n>=1&&n<=indices.length)
  const db=setup(),{key,plan,dir}=db,folder=join(dir,'through-'+n)
  const summary=get(folder,'summary'),rows=get(folder,'rows')
  assert.deepEqual(plan,get(dir,'plan'))
  assert.equal(summary.key,key)
  assert.equal(summary.hash,digest(rows))
  assert.deepEqual(rows.map(id),plan.tasks.slice(0,n*9).map(({t})=>id(t)))
  return {...db,summary,rows}
}
export async function run({verify=false,repeat=false,through=6,threads=2}={}){
  assert.ok([1,2].includes(threads)&&Number.isInteger(through)&&through>=1&&through<=indices.length)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,plan,dir}=setup(),closed=verify||repeat||existsSync(join(dir,'through-6','summary.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    console.log(JSON.stringify({key,threads,through}))
    const rows=[],passes=[]
    for(const index of indices.slice(0,through)){
      const tasks=plan.tasks.filter(j=>j.t.index===index)
      const jobs=tasks.flatMap(({t,town,options})=>names.map(arm=>({t,town,arm,q:options[arm],key,dir,verify:closed,repeat})))
      const games=await batch(url,tag,jobs,null,threads)
      const current=gather(tasks,games,dir)
      rows.push(...current)
      passes.push({index,hash:digest(current),...summarize(current)})
      const groups=f=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,g])=>[k,summarize(g)]))
      const summary={key,hash:digest(rows),passes,all:summarize(rows),players:groups(t=>t.players),
        cap:groups(t=>t.town===1?'strict':'modest')}
      for(const [k,v] of Object.entries({rows,summary}))write(join(dir,'through-'+passes.length),k,v,closed)
      console.log(JSON.stringify({index,n:rows.length,hash:summary.hash,frequency:summary.all.frequency,distinct:summary.all.distinct}))
    }
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},
    repeat:{type:'boolean'},through:{type:'string'}}})
  await run({...v,through:Number(v.through??6),threads:Number(v.threads??2)})
}
