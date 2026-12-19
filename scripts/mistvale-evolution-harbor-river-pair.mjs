// Training-only comparison on the entire previously sampled panel. The
// opponents and the replacement seat match the original River baseline.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,game,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {design,home} from './mistvale-evolution-harbor-river-games.mjs'
import {paired} from './mistvale-evolution-harbor-river-cycle.mjs'
import {divergence} from './mistvale-evolution-harbor-river-signals.mjs'
import {effective,distinct,receipt} from './mistvale-evolution-harbor-river-distinct.mjs'

const audit='291f9ad24a62fff34aee727ca7b421f102eb3e05ffddcba22b0a0fc34be88bd0'
const revision=version([import.meta.url,...['distinct','games','cycle','signals'].map(s=>
  'mistvale-evolution-harbor-river-'+s+'.mjs')])
const arms={hall:[4,7,24,30,31,34],risk:[15,16,17,18,19,40]}
const get=(dir,k)=>read(join(dir,k+'.json'))
function candidates(){
  const record=get(join(home,'audit',audit),'result')
  assert.equal(digest(record),audit)
  const models=[],history={}
  for(const [arm,stages] of Object.entries(arms)){
    const first=models.length
    const rows=stages.map(n=>{
      const path=join(home,'../river','stage-'+String(n).padStart(6,'0'))
      const model=get(path,'model'),summary=get(path,'summary'),label=record.river.rows[n-1]
      assert.equal(summary.hashes.model,digest(model))
      const {schema,...core}=effective(model)
      assert.equal(digest(core),label.key)
      assert.equal(model.stage,n)
      assert.equal(model.strategyLimit,1)
      assert.equal(model.heads.strategy.trees[0][3][3][0],'a'+arm)
      models.push({n,arm,model})
      return label
    })
    const sum=f=>rows.reduce((s,t)=>s+f(t),0)
    history[arm]={stages,signature:digest(effective(models[first].model)),
      maps:sum(t=>t.admittedMaps),base:sum(t=>t.wins[0]),wins:sum(t=>t.wins[1]),
      gained:sum(t=>t.gained),lost:sum(t=>t.lost),extraTimeouts:sum(t=>t.timeouts[1]-t.timeouts[0])}
  }
  return {models,history}
}
export function setup(){
  const db=design(43),scores=get(db.dir,'scores'),book=get(db.dir,'summary')
  assert.equal(book.key,db.key)
  assert.equal(book.scores,digest(scores))
  assert.equal(digest(get(db.dir,'plan')),db.key)
  const {models,history}=candidates()
  const requests=[],tasks=[]
  for(let block=1;block<=6;block++)for(const players of [2,3,4]){
    const map=db.plan.maps.filter(t=>t.config.sides===players)[block-1],{i,config,terrain}=map
    for(let seat=0;seat<players;seat++){
      const base=scores.find(t=>t.i===i&&t.seat===seat&&t.arm==='base')
      const context={config,terrain,seat,combat:base.combat,engine:db.plan.engine,
        driver:revision,opponents:Array(players-1).fill(db.plan.domain)}
      tasks.push({block,i,seat,players,base:base.link})
      for(const {model,n} of models)requests.push({id:[i,seat,n].join('/'),input:{...context,model}})
    }
  }
  const {queue,labels}=distinct(requests)
  assert.equal(queue.length,tasks.length*2)
  assert.equal(labels.length,tasks.length*12)
  const plan={revision,audit,source:db.key,history,models,tasks,labels}
  const key=digest(plan),dir=join(home,'pair',key)
  return {key,dir,plan,db,queue,requests}
}
function play(M,db,map,seat,weights){
  const brain={weights,memory:{}}
  return game(M,db.weights,map,seat,(api,ctx,spec,record)=>v=>api.v1313Turn(v,{
    ...brain,decide(kind,options,pick){
      if(kind==='strategy'&&pick){
        const {hall,risk}=options[pick].x
        record({round:v.round,from:options[0].name,to:options[pick].name,hall,risk})
      }
      return pick
    }
  }))
}
function evaluate(M,g,t,arm,verify,repeat){
  const {dir,plan,db}=g,{i,seat}=t,map=db.plan.maps.find(m=>m.i===i)
  const id=[i,seat,arms[arm][0]].join('/')
  const job=g.queue.find(q=>q.id===id)
  const file=join(dir,'games',job.key+'.json.gz')
  const run=()=>play(M,db,map,seat,job.input.model)
  if(!existsSync(file)){
    assert.ok(!verify)
    const one=run(),review=check(M,map,one,seat)
    compress(file,{one,review,link:digest([job.key,one,review])})
  }
  const {one,review,link}=packed(file)
  assert.equal(link,digest([job.key,one,review]))
  assert.equal(one.data.combat,job.input.combat)
  if(verify)assert.deepEqual(check(M,map,one,seat),review)
  if(repeat)assert.equal(digest(run()),digest(one))
  const proof=receipt(job.input,{link})
  const seen=distinct(g.requests.filter(q=>q.id.startsWith(i+'/'+seat+'/')),[proof])
  assert.equal(seen.queue.length,1)
  assert.equal(seen.labels.filter(q=>q.evidence).length,6)
  assert.equal(plan.labels.find(t=>t.id===id).key,job.key)
  return {one,proof}
}
function collect(M,g,t,verify,repeat){
  const {db}=g,{i,seat}=t
  const b=packed(join(db.dir,'games',[i,seat,'base'].join('-')+'.json.gz'))
  assert.equal(digest([b.request,b.one,b.receipt]),t.base)
  const base=b.one.data
  const row={...t,terrain:base.terrain}
  function score(d){
    return {hash:d.hash,win:d.result.winner===seat,timeout:d.result.reason==='timeout',
      winner:d.result.winner,rounds:d.result.rounds,repairs:d.repairs.length}
  }
  row.base={...score(base),link:t.base}
  const records={}
  for(const arm of Object.keys(arms)){
    const {one,proof}=evaluate(M,g,t,arm,verify,repeat)
    const moves=one.observations.map(q=>q.value)
    assert.ok(moves.length<=1)
    records[arm]=one.data
    row[arm]={...score(one.data),link:proof.evidence.link,pick:moves[0]??null,
      difference:divergence(base,one.data,seat)}
    if(!moves.length)assert.equal(one.data.hash,base.hash)
  }
  row.first=divergence(records.hall,records.risk,seat)
  return row
}
const compare=ts=>({hall:paired(ts,'hall'),risk:paired(ts,'risk'),riskVsHall:paired(ts,'risk','hall'),
  edits:Object.fromEntries(['hall','risk'].map(k=>[k,ts.filter(t=>t[k].pick).length]))})
export function run({through=6,verify=false,repeat=false}={}){
  assert.ok(Number.isInteger(through)&&through>=1&&through<=6)
  const g=setup(),{key,dir,plan}=g,M=native()
  installKnownForts(M)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const rows=[]
    console.log(JSON.stringify({key,history:plan.history,requests:plan.labels.length,distinct:g.queue.length}))
    for(let k=1;k<=through;k++){
      const block=join(dir,'block-'+k),closed=verify||existsSync(join(block,'summary.json'))
      for(const t of plan.tasks.filter(t=>t.block===k)){
        rows.push(collect(M,g,t,closed,repeat))
        console.log(rows.length+'/'+plan.tasks.length)
      }
      const summary={key,k,hash:digest(rows),all:compare(rows),
        players:Object.fromEntries([2,3,4].map(n=>[n,compare(rows.filter(t=>t.players===n))]))}
      write(block,'rows',rows,closed)
      write(block,'summary',summary,closed)
      console.log(JSON.stringify(summary.all))
    }
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string',default:'6'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  run({...v,verify:v.verify||v.repeat,through:Number(v.through)})
}
