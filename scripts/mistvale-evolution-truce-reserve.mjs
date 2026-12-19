// Continue the unsolved queue. Train a selector on completed action cuts,
// then charge one previously untried cut per seat per wave.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {get,baseline} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-truce-games.mjs'
import {paused,validate} from './mistvale-evolution-truce-pause.mjs'
import {truce} from './mistvale-evolution-truce-play.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {frames} from './mistvale-evolution-truce-frames.mjs'
import {survey} from './mistvale-evolution-truce-survey.mjs'
import {forecast} from './mistvale-evolution-truce-radar.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
const prior='f2c0cf8839d1ad8439c6337eac36b9b8356f65c9af6be2931fd938698fa95676'
const url=new URL(import.meta.url)
const revision=version([url.href,...['truce-archive','truce-pause','truce-survey','truce-radar','truce-frames',
  'truce-play','rendezvous-play','sentry-atlas','crossfire-index','pivot-elite'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='truce-reserve/'+revision
const id=t=>t.i+'/'+t.seat
const indexed=rows=>new Map(rows.map(t=>[id(t),t]))
function category(action){
  const kind=action.op??action.kind
  if(['buy','sell'].includes(kind))return 'market'
  if(['capital','upgrade','build'].includes(kind))return 'city'
  if(['recruit','hireHero'].includes(kind))return 'troops'
  if(['train','promote','equip'].includes(kind))return 'training'
  if(['use','craft'].includes(kind))return 'supply'
  return null
}
export function position(cut,p,model){
  const danger=model?forecast(model,p).danger:null
  return {group:category(cut.action),players:p.players,free:!p.town,
    age:p.round<=4?'opening':p.round<=7?'deploy':'late',risk:danger===null?'unknown':danger>=.25?'high':'low',
    near:p.cover>0,cash:p.gold>=15,pressure:!!p.fronts,stock:p.stock>0}
}
export function estimate(x,history){
  let local=0,hits=0,global=0,won=0
  for(const {s,success} of history){
    if(s.group!==x.group)continue
    const w=(s.free===x.free?1:.25)*(s.age===x.age?1:.4)*(s.players===x.players?1:.65)
    const scale=.3+.14*['risk','near','cash','pressure','stock'].filter(k=>s[k]===x[k]).length
    global++;won+=+success
    local+=w*scale
    hits+=w*scale*Number(success)
  }
  const prior=(won+1)/(global+14)
  return (hits+5*prior)/(local+5)
}
export function proposals(t,data,row,model,seen,history){
  const options=[],groups=new Set()
  for(const f of row.frames){
    if(f.p.round<3)continue
    for(let j=f.offset;j<data.trace.length;j++){
      const [seat,round,action]=data.trace[j]
      if(seat!==t.seat||round!==f.p.round)break
      const group=category(action)
      if(!group||seen.has(j)||groups.has(round+'/'+group))continue
      groups.add(round+'/'+group)
      const cut={round,offset:j,step:j-f.offset,action,kind:'economy'}
      const s=position(cut,f.p,model)
      options.push({s,cut,value:estimate(s,history)})
    }
  }
  return options.sort((a,b)=>b.value-a.value||b.cut.round-a.cut.round||a.cut.offset-b.cut.offset)
}
function play(M,src,intent,cut){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    let events=[]
    const base=truce(M,{...team,notify:e=>events.push(e)},intent,()=>'base')
    return checked(M,team,live=>{
      const driver=base(live)
      let j=0
      return {next(v){
        events=[]
        const a=driver.next(v)
        if(v.round===cut.round&&j++===cut.step){
          assert.deepEqual(a,cut.action)
          log.push(cut)
          return {kind:'end'}
        }
        for(const e of events)team.notify(e)
        return a
      }}
    },r=>repairs.push(r))
  })
  return {data,log,repairs}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify,arm,pick})=>{
    const {cut}=pick,{i,seat,index,players,terrain}=t,src=fetch(t),old=baseline(t,src).data
    const file=join(dir,arm,i+'-'+seat+'.json.gz')
    const request=digest([key,t,src.proof,src.env.config.policy,arm,pick])
    const replay=()=>play(M,src,intent,cut)
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=replay()
      validate(t,old,cut,game)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:q,link,game}=packed(file)
    assert.equal(q,request)
    assert.equal(link,digest([request,game]))
    const r=validate(t,old,cut,game),wins=[]
    if(r.win||game.repairs.length)assert.deepEqual(replay(),game)
    if(r.win)wins.push(evidence(t,src.proof,arm,file,link,game.data,r))
    return {i,seat,index,players,terrain,results:{base:t.source,[arm]:r},wins,
      trials:{[arm]:{link,repairs:game.repairs.length,...pick}}}
  })
}
export async function run(limit,verify=false,workers=3){
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=12)
  const parentDir=join(home,'archive',prior),old=get(parentDir,'summary')
  let rows=get(parentDir,'rows')
  assert.equal(digest(get(parentDir,'plan')),prior)
  assert.equal(old.key,prior)
  assert.equal(digest(rows),old.hash)
  const db=paused(),records=frames(),risk=survey(),fetch=input()
  const scenes=indexed(records.rows),tasks=indexed(db.tasks),seen=new Map(),history=[]
  const plan={revision,prior,engine:environment(),before:old.hash,intent:frozen().seal.key,
    pause:db.summary.hash,frames:records.summary.hash,risk:risk.summary.models}
  const key=digest(plan),dir=join(home,'reserve',key)
  write(dir,'plan',plan,verify)
  for(const t of db.rows){
    const frames=scenes.get(id(t)).frames
    seen.set(id(t),new Set(Object.values(t.trials).map(r=>r.cut.offset)))
    const cut=t.trials.reserve?.cut,p=cut&&frames.find(f=>f.p.round===cut.round)?.p
    if(p)history.push({s:position(cut,p,risk.models[t.index-1]),success:t.results.reserve.win})
  }
  const wave=[],originals=new Map()
  for(const t of rows)if(!t.wins.length&&!scenes.get(id(t)).frames[0].p.town){
    const task=tasks.get(id(t))
    originals.set(id(t),baseline(task,fetch(task)).data)
  }
  for(let round=1;round<=limit;round++){
    const arm='economy-'+round,jobs=[]
    for(const t of rows){
      if(t.wins.length||!originals.has(id(t)))continue
      const s=scenes.get(id(t)),original=originals.get(id(t))
      const [pick]=proposals(t,original,s,risk.models[t.index-1],seen.get(id(t)),history)
      if(pick)jobs.push({key,dir,arm,pick,t:tasks.get(id(t)),verify})
    }
    if(!jobs.length)break
    const spec={arm,history:digest(history),count:history.length,
      jobs:jobs.map(j=>[id(j.t),j.pick])}
    write(dir,arm+'-plan',spec,verify)
    console.log(JSON.stringify({key,arm,active:jobs.length,training:history.length}))
    const results=await batch(url,tag,jobs,null,workers)
    const {merged,added}=add(rows,results)
    rows=merged
    for(const t of results){
      const {cut,s}=t.trials[arm]
      assert.ok(!seen.get(id(t)).has(cut.offset))
      seen.get(id(t)).add(cut.offset)
      history.push({s,success:t.results[arm].win})
    }
    const summary={arm,added,trials:results.length,actions:results.reduce((a,t)=>a+t.results[arm].actions,0),
      repairs:results.reduce((a,t)=>a+t.trials[arm].repairs,0),hash:digest(results),after:digest(history),inventory:digest(rows)}
    write(dir,arm+'-results',results,verify)
    write(dir,arm+'-summary',summary,verify)
    wave.push(summary)
    console.log(JSON.stringify({round,added,total:totals(rows).won}))
  }
  const end=join(dir,'through-'+limit)
  const pending=rows.filter(t=>!t.wins.length).map(id)
  const summary={key,wave,hash:digest(rows),pending:digest(pending),model:digest(history),all:totals(rows),
    players:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))}))}
  for(const t of rows)for(const {arm,score,witnessed:w} of t.wins.filter(u=>/^economy-\d+$/.test(u.arm))){
    const {request,game,link}=packed(join(home,'../../../..',w.path))
    assert.equal(link,w.link)
    assert.equal(digest([request,game]),link)
    assert.deepEqual(terminal(game.data,t.seat),score)
    assert.ok(score.win)
  }
  for(const [k,o] of Object.entries({rows,pending,model:history,summary}))write(end,k,o,verify)
  console.log(JSON.stringify({key,limit,all:summary.all}))
}
if(isMainThread&&import.meta.main)await run(Number(process.argv[2]??2),process.argv.includes('--verify'),Number(process.env.TRUCE_WORKERS||3))
