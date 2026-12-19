// Frozen live choice on previously used development maps. No retry head,
// training, map selection by outcome or promotion. Native engines only.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {batch} from './mistvale-parallel.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {root,version,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {allocate} from './mistvale-evolution-pivot-arena.mjs'
import {choose,deploy} from './mistvale-evolution-wardpair-learn.mjs'

const base=join(root,'training/mistvale/evolution')
export const home=join(base,'crossfire-eval')
const fit='67363cbf903f27a6fb10561247ab352a36e404c0f2baa7ac54b3958d3369ab0c'
const playerKey='9a25f0e180e412e09b0a760807a8b3b7c136a3d4be3e8661ba177e15390c8f9e'
const prior='b8cf7f9dc70ca364e66068cfd845b24ba7383f2b5e770e443359bd1d387d54ff'
const receipt='f250df811531d053f467696d0ceb57c50171c4a046fe87228c099621f2477c42'
const previous=join(base,'pivot/arena',prior)
const get=(dir,name)=>read(join(dir,name+'.json'))
const revision=version([import.meta.url,'mistvale-free-for-all.mjs','mistvale-v138-ffa.mjs',
  ...['pivot-arena','pivot-policy','pivot-window','wardpair-learn','wardpair-policy','pressure-hold',
    'detach-policy','detach-lanes','beacon-orders','relief-mask','contact-field','maneuver-stage',
    'maneuver-intent','maneuver-policy','rendezvous-sight','rendezvous-play','known-forts','runtime',
    'council-games','campaign-stats','rank-boards','adaptive-driver','fork-source','fork-play']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
const url=new URL(import.meta.url),tag='crossfire-eval/'+revision
const label=t=>t.i+'/'+t.seat

export function validatePlayer(p){
  assert.deepEqual(Object.keys(p),['switch'])
  assert.deepEqual(Object.keys(p.switch),['w'])
  assert.ok(Array.isArray(p.switch.w)&&p.switch.w.length===15&&p.switch.w.every(Number.isFinite))
  assert.equal(digest(p),playerKey)
  return p
}
export function validatePanel(tasks,excluded){
  const maps=Map.groupBy(tasks,t=>t.terrain)
  assert.equal(maps.size,36)
  assert.equal(new Set(tasks.map(t=>t.i)).size,36)
  for(const [terrain,group] of maps){
    assert.ok(!excluded.has(terrain),'Contaminated development map')
    const {index,i,players}=group[0]
    assert.ok([51,52].includes(index)&&[2,3,4].includes(players))
    assert.ok(group.every(t=>t.index===index&&t.i===i&&t.players===players&&t.victory==='leaders'))
    assert.deepEqual(group.map(t=>t.seat).sort(),Array.from({length:players},(_,j)=>j))
  }
  for(const n of [51,52])for(const p of [2,3,4])
    assert.equal(tasks.filter(t=>t.index===n&&t.players===p).length,6*p)
}
export function setup(){
  const f=join(base,'wardpair/fit',fit)
  const training=get(f,'plan'),stamp=get(f,'summary'),trainRows=get(f,'rows')
  assert.equal(digest(training),fit)
  assert.deepEqual([training.split,training.through,stamp.key,stamp.player],['search',36,fit,playerKey])
  assert.equal(digest(trainRows),stamp.hash)
  const player=validatePlayer(get(f,'player'))
  const old=allocate()
  assert.equal(old.key,prior)
  assert.deepEqual(get(previous,'plan'),old.plan)
  assert.deepEqual(get(previous,'weights'),old.weights)
  assert.deepEqual(get(previous,'blocked'),old.blocked)
  const rows=get(previous,'rows'),summary=get(previous,'summary')
  assert.equal(digest(summary),receipt)
  assert.equal(summary.key,prior)
  assert.equal(digest(rows),summary.hash)
  assert.deepEqual(get(previous,'verified'),{key:prior,hash:summary.hash,receipt})
  assert.equal(rows.length,old.plan.tasks.length)
  for(const [j,t] of old.plan.tasks.entries())for(const [k,v] of Object.entries(t))assert.deepEqual(rows[j][k],v)
  const trained=new Set(trainRows.map(t=>t.terrain)),blocked=new Set(old.blocked)
  assert.equal(trained.size,72)
  for(const terrain of trained)assert.ok(blocked.has(terrain))
  const tasks=old.plan.tasks.filter(t=>t.victory==='leaders')
  validatePanel(tasks,blocked)
  const {shared,intent}=old.weights,weights={shared,intent,player}
  const plan={revision,engine:environment(),fit,playerKey,prior,receipt,weights:digest(weights),
    oldWeights:old.plan.weights,excluded:old.plan.blocked,trainingMaps:digest([...trained].sort()),
    split:'dev',indices:[51,52],mode:'leaders',opponent:'v1312',control:'stay',
    protocol:'Previously used development maps. All seats, one native deploy per seat. No retries.',tasks}
  const key=digest(plan),dir=join(home,key)
  const source=new Map(rows.map(t=>[label(t),{link:t.links.stay,score:t.results.stay}]))
  return {dir,key,plan,tasks,weights,source}
}
function simulate(M,weights,proof){
  const choices=[],repairs=[]
  const data=match(M,proof,ctx=>{
    let round
    const start=deploy(M,parent(ctx,weights.shared),weights.intent,weights.player,
      e=>choices.push({round,...e}),e=>repairs.push(e))
    return v=>{round=v.round;return start(v)}
  })
  return {data,choices,repairs}
}
export function compare(old,game,seat,player){
  const {data,choices}=game
  assert.equal(old.terrain,data.terrain)
  assert.equal(old.combat,data.combat)
  assert.ok(choices.length<=1)
  const choice=choices[0]
  if(choice){
    assert.ok(choice.x.length===15&&choice.x.every(n=>Number.isFinite(n)&&Math.abs(n)<=1))
    assert.equal(choose(player,choice.x),choice.choice)
    assert.ok(Number.isInteger(choice.round)&&choice.round>=4&&choice.round<=30)
    const first=old.trace.findIndex(([k,r])=>k===seat&&r===choice.round)
    assert.ok(first>=0)
    assert.deepEqual(data.trace.slice(0,first),old.trace.slice(0,first))
  }
  if(!choice||old.hash===data.hash){
    assert.equal(old.hash,data.hash)
    assert.deepEqual(old.trace,data.trace)
    assert.deepEqual(old.result,data.result)
    return null
  }
  const offset=data.trace.findIndex((t,j)=>JSON.stringify(t)!==JSON.stringify(old.trace[j]))
  assert.ok(offset>=0&&old.trace[offset])
  const [k,round,action]=data.trace[offset]
  assert.ok(k===seat&&round>=choice.round)
  assert.deepEqual(old.trace[offset].slice(0,2),[seat,round])
  const prefix=data.trace.slice(0,offset)
  assert.deepEqual(prefix,old.trace.slice(0,offset))
  return {offset,round,prefix:digest(prefix),original:old.trace[offset][2],action}
}
function inspect(data,proof){
  const score=terminal(data,proof.row.seat)
  scan({proof,base:{...data,win:score.win}},undefined,[])
  return score
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),sets=new Map()
  installKnownForts(M)
  await batch(url,tag,null,({dir,key,t,verify,repeat,oldWeights,expected,source})=>{
    const {i,index,seat,terrain}=t
    if(!sets.has(index))sets.set(index,boards(index,{worker:true}))
    const proof=sets.get(index).load(t),{row}=proof
    assert.deepEqual([row.terrain,row.split,row.rival,row.config.victory],[terrain,'dev','v1312','leaders'])
    const weights=get(dir,'weights')
    assert.equal(digest(weights),expected)
    validatePlayer(weights.player)
    const request=digest([key,t,proof,expected])
    const name=i+'-'+seat+'.json.gz',file=join(dir,'games',name)
    const play=()=>simulate(M,weights,proof)
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=play()
      compress(file,{request,game,link:digest([request,game])})
    }
    const {game,link,request:q}=packed(file)
    assert.equal(request,q)
    assert.equal(link,digest([request,game]))
    const old=packed(join(previous,'stay',name))
    assert.equal(old.request,digest([prior,t,proof,'stay',oldWeights]))
    assert.equal(old.link,source.link)
    assert.equal(old.link,digest([old.request,old.game]))
    const staged=inspect(old.game.data,proof),learned=inspect(game.data,proof)
    assert.deepEqual(staged,source.score)
    const change=compare(old.game.data,game,seat,weights.player)
    if(repeat&&(staged.win!==learned.win||game.repairs.length))assert.deepEqual(play(),game)
    return {...t,fog:row.config.fog,cap:row.config.townLimits?.actions??0,original:old.link,link,
      results:{staged,learned},choice:game.choices[0]??null,change,
      controlRepairs:old.game.log.repairs.length,repairs:game.repairs.length}
  })
}
export function stats(rows){
  const play=report(rows,['staged','learned'])
  const gained=[],lost=[]
  const choices={}
  for(const t of rows){
    const {staged:a,learned:b}=t.results
    if(a.win!==b.win)(b.win?gained:lost).push(label(t))
    const group=t.choice?.choice??'none'
    const s=choices[group]??={seats:0,changed:0,gained:0,lost:0}
    s.seats++
    s.changed+=Number(!!t.change)
    s.gained+=Number(!a.win&&b.win)
    s.lost+=Number(a.win&&!b.win)
  }
  return {play,gained,lost,choices,repairs:rows.reduce((n,t)=>n+t.repairs,0),
    controlRepairs:rows.reduce((n,t)=>n+t.controlRepairs,0)}
}
export async function run({threads=3,verify=false,repeat=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=3)
  const {dir,key,plan,tasks,weights,source}=setup()
  if(repeat)verify=true
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    write(dir,'weights',weights,verify)
    console.log(JSON.stringify({dir,key,threads,seats:tasks.length}))
    const jobs=tasks.map(t=>({dir,key,t,verify,repeat,oldWeights:plan.oldWeights,
      expected:plan.weights,source:source.get(label(t))}))
    const rows=await batch(url,tag,jobs,null,threads)
    const by=k=>Object.fromEntries(Array.from(Map.groupBy(rows,t=>t[k]),([v,group])=>[v,stats(group)]))
    const summary={key,hash:digest(rows),...stats(rows),byBatch:by('index'),byFog:by('fog')}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({hash:summary.hash,...summary.play.all,choices:summary.choices,
      repairs:summary.repairs,controlRepairs:summary.controlRepairs}))
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},threads:{type:'string'}}})
  await run({...values,threads:Number(values.threads??3)})
}
