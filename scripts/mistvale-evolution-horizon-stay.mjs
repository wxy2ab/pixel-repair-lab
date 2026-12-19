// A controlled ablation of hold. Keep ordinary attacks and other units'
// movement. Replan only if the AI would walk its interceptor away again.
// Changes to the planning view must never change the real game rules.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {horizonTurn} from './mistvale-evolution-horizon-policy.mjs'
import {home,setup,block} from './mistvale-evolution-horizon-games.mjs'

const revision=version([import.meta.url]),tag='horizon-stay/'+revision
export const dir=join(home,'stay',revision)
const gate={version:4,tree:{arm:'hold'}}
const dest=id=>join(dir,'games',id+'.json.gz')
const same=(a,id)=>a.kind==='move'&&a.id===id

export function planningView(v,id,retired=false){
  return {...v,units:v.units.map(t=>!t.side&&t.id===id?{...t,mp:0,acted:retired||t.acted}:t)}
}

export function stayTurn(M,live,model,note){
  let unit,locked=false,retired=false
  const build=v=>horizonTurn(M,M.v1313Turn,v,model,gate,event=>{
    if(event.kind==='edit')unit=event.action.id
    note(event)
  })
  let driver=build(live)
  return {next(v=live){
    const before=unit
    let action=driver.next(locked?planningView(v,unit,retired):v)
    if(before!==undefined&&same(action,before)){
      // A skill or queued sequence can restore movement. Retire the
      // actor for planning if a stationary attack plan did not suffice.
      const original=action
      retired=locked
      locked=true
      for(let i=0;i<2;i++){
        const view=planningView(v,unit,retired)
        driver=build(view)
        action=driver.next(view)
        if(!same(action,unit)||retired)break
        retired=true
      }
      note({kind:'stay',round:v.round,unit,original,action,retired})
    }
    return action
  }}
}

export function departures(trace,changes,seat){
  const out=[]
  for(const {offset,round,action} of changes){
    assert.deepEqual(trace[offset],[seat,round,action])
    assert.equal(action.kind,'move')
    for(let i=offset+1;i<trace.length;i++){
      const [k,r,a]=trace[i]
      if(k!==seat||r!==round||a.kind==='end')break
      if(same(a,action.id)){out.push(i);break}
    }
  }
  return out
}

function simulate(M,{row,pool}){
  const {seat,config,rival,terrain}=row
  assert.equal(rival,'v1312')
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0,view=game.view
    assert.equal(digest(M.mapOf(view()).tiles),terrain)
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],events=[]
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat)return v=>M.v1312Turn(v,{...M.v1312Model,memory})
      const model={memory,weights:pool.champion}
      return v=>stayTurn(M,v,model,e=>events.push({offset:trace.length,...e}))
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {combat,terrain,trace,events,hash:traceHash(trace),result}
  }finally{game.dispose()}
}

function task(M,env,{j,i,seat,locked,replay}){
  const book=block(j,env)
  const {players,terrain,original,results:{hold}}=book.rows.find(t=>t.i===i&&t.seat===seat)
  const stats=({win,rounds,losses,timeout,actions,hash})=>({win,rounds,losses,timeout,actions,hash})
  const row={i,seat,players,terrain,original:stats(original),hold:stats(hold),
    changes:hold.changes.length,departures:[],interventions:[],stay:stats(hold)}
  if(!row.changes){assert.deepEqual(row.original,row.hold);return row}
  const {data,link}=packed(join(home,'games',hold.input+'.json.gz'))
  assert.equal(link,hold.link)
  assert.equal(link,digest([hold.input,data]))
  assert.equal(data.hash,traceHash(data.trace))
  assert.equal(data.terrain,terrain)
  assert.deepEqual(stats(terminal(data,seat)),row.hold)
  assert.deepEqual(data.events.filter(t=>t.kind==='edit'),hold.changes)
  row.departures=departures(data.trace,hold.changes,seat)
  if(!row.departures.length)return row
  const input=digest([revision,book.hash,i,seat,link])
  const file=dest(input),run=()=>simulate(M,env.get({i,seat,players}).proof)
  const missing=!existsSync(file)
  assert.ok(!missing||!locked&&!replay,'Missing sealed stay trial')
  const trial=missing?run():packed(file).data
  const hash=digest([input,trial])
  if(!missing)assert.equal(packed(file).link,hash)
  if(replay)assert.equal(digest([input,run()]),hash)
  assert.equal(trial.hash,traceHash(trial.trace))
  assert.equal(trial.terrain,terrain)
  assert.equal(trial.combat,data.combat)
  const edits=trial.events.filter(t=>t.kind==='edit')
  row.interventions=trial.events.filter(t=>t.kind==='stay')
  const first=row.departures[0]
  assert.equal(row.interventions[0].offset,first)
  assert.deepEqual(trial.trace.slice(0,first),data.trace.slice(0,first))
  assert.deepEqual(row.interventions[0].original,data.trace[first][2])
  // A retained movement order counts as a residual departure.
  for(const t of row.interventions){
    assert.deepEqual(trial.trace[t.offset],[seat,t.round,t.action])
    assert.ok(edits.some(e=>e.round===t.round&&e.action.id===t.unit&&e.offset<t.offset))
  }
  const residual=departures(trial.trace,edits,seat)
  // FFA can hand a leaderless army over to a separate fallback driver.
  // Count any subsequent move explicitly, never certify a stationary unit
  // on the strength of a blocked order alone.
  row.residual=residual
  row.stay=stats(terminal(trial,seat))
  if(missing)compress(file,{data:trial,link:hash})
  return {...row,input,link:hash}
}

export function summary(rows){
  const sum=f=>rows.reduce((s,r)=>s+Number(f(r)),0)
  const changed=rows.filter(r=>r.interventions.length)
  return {seats:rows.length,changed:changed.length,edits:sum(r=>r.changes),
    departures:sum(r=>r.departures.length),
    blocked:sum(r=>r.interventions.filter(t=>!same(t.action,t.unit)).length),
    retired:sum(r=>r.interventions.filter(t=>t.retired).length),
    residual:sum(r=>r.residual?.length??0),original:sum(r=>r.original.win),
    hold:sum(r=>r.hold.win),stay:sum(r=>r.stay.win),gained:sum(r=>r.stay.win&&!r.hold.win),
    lost:sum(r=>r.hold.win&&!r.stay.win),unique:sum(r=>r.stay.win&&!r.original.win&&!r.hold.win)}
}
if(workerData===tag){
  const M=runtime(),env=setup(true)
  installKnownForts(M)
  await batch(new URL(import.meta.url),tag,null,t=>task(M,env,t))
}
export async function audit({count=12,threads=2,verify=false,replay=false}={}){
  assert.ok(Number.isSafeInteger(count)&&count>0&&count<=24)
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=16)
  const env=setup(true),release=verify||replay?()=>{}:lock(dir)
  try{
    const rows=[],plan={revision,source:env.key}
    write(dir,'plan',plan,verify||replay)
    let prev=digest(plan)
    for(let j=0;j<count;j++){
      const book=block(j,env),label='through-'+j
      const locked=verify||replay||existsSync(join(dir,label+'.json'))
      const jobs=book.rows.map(({i,seat})=>({j,i,seat,locked,replay}))
      const out=await batch(new URL(import.meta.url),tag,jobs,null,threads)
      const batchRows=jobs.map(job=>out.find(r=>r.i===job.i&&r.seat===job.seat))
      rows.push(...batchRows)
      const data={prev,j,source:book.hash,rows:batchRows,total:summary(rows)}
      write(dir,label,data,locked)
      prev=digest(data)
      console.log(JSON.stringify({j,...data.total}))
    }
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},replay:{type:'boolean'}}})
  for(const k of ['count','threads'])if(k in v)v[k]=Number(v[k])
  await audit(v)
}
