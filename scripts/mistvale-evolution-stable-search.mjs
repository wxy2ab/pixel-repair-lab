// A rescue trial on the winners that failed every repeat. Keep the program
// fixed across the five games on a map. Protected paths are rechecked from
// the initial position after each accepted edit. No stream is a feature.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {elect} from './mistvale-evolution-relay-policy.mjs'
import {study,simulate,describe} from './mistvale-evolution-relay-games.mjs'
import {dir,isolated} from './mistvale-evolution-rank-games.mjs'
import {select} from './mistvale-evolution-stable-select.mjs'

const base=join(dir,'robust'),folder=join(dir,'stable'),tag='stable-search/'
const streams=[0,51,52,53,54]
const source='1c6cd8af4b820f342d6d99095008e4a4f59901d8acaa7fc787f5b2957bf13f98'
const path=(layer,job)=>join(folder,layer,digest(job)+'.json.gz')
const revision=()=>version([import.meta.url,...['stable-select','relay-games','relay-policy','rank-cache',
  'relay-tactics','known-forts'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const agrees=(program,path)=>path.events.every(e=>elect(program,e)===e.choice)
const count=paths=>paths.filter(t=>t.win).length
const small=({hash,link,stream,combat,win,timeout,rounds,losses,actions})=>
  ({hash,link,stream,combat,win,timeout,rounds,losses,actions})

if(workerData?.startsWith?.(tag)){
  const layer=workerData.split('/')[1]
  assert.ok(['games','confirm','holdout'].includes(layer))
  const {shared}=core(),M=runtime()
  installKnownForts(M)
  if(layer==='games')installRankCache(M)
  await batch(new URL(import.meta.url),tag+layer+'/'+revision(),null,({proof,job})=>{
    assert.equal(job.input,digest(proof))
    const data=simulate(shared,proof,job),link=digest([job,data])
    describe(job,proof,data,link)
    const file=path(layer,job)
    assert.ok(!existsSync(file))
    compress(file,{data,link})
    return link
  })
}
export async function play(jobs,layer,{threads,verify}){
  const missing=jobs.filter(t=>!existsSync(path(layer,t.job)))
  assert.equal(new Set(jobs.map(t=>digest(t.job))).size,jobs.length)
  if(missing.length){
    assert.ok(!verify,'Missing committed trajectory')
    await batch(new URL(import.meta.url),tag+layer+'/'+revision(),missing.sort((a,b)=>b.cost-a.cost),null,threads)
  }
  return jobs.map(({job,proof})=>{
    const {data,link}=packed(path(layer,job))
    return describe(job,proof,data,link)
  })
}
export async function prepare(){
  const plan=read(join(base,'plan.json')),summary=read(join(base,'summary.json'))
  assert.equal(digest(summary),source)
  assert.equal(digest(plan),summary.key)
  const dbs={},boards=[]
  for(const entry of summary.stats.boards){
    if(entry.primary.wins>0)continue
    const m=plan.maps.find(t=>t.id===entry.id),{index,origin,id,group}=m
    const db=dbs[group]??=isolated(await study(group,{verify:true}),{verify:true})
    assert.equal(db.key,plan.inputs[group])
    const proof=db.proofs[index],{program,link}=m.winners[0]
    const job=(program,stream)=>db.job(index,program,stream)
    const paths=streams.map(stream=>{
      if(!stream)return db.load(job(program,stream))
      const j=job(program,stream),old=summary.games.find(t=>t.job===digest(j))
      assert.ok(old.role==='primary'&&!old.win&&old.stream===stream)
      const path=join(base,'games',id,digest(j)+'.json.gz')
      const cache=packed(path)
      assert.equal(cache.link,old.link)
      return describe(j,proof,cache.data,cache.link)
    })
    assert.ok(paths[0].link===link&&paths[0].win&&count(paths)===1)
    assert.ok(paths.every(t=>agrees(program,t)))
    boards.push({id,origin,proof,job,paths,program,initial:program,history:[program]})
  }
  assert.equal(boards.length,6)
  return boards
}

function item(board,program,t){
  return {proof:board.proof,job:board.job(program,t.stream),cost:t.actions}
}
export function score(paths,trial){
  assert.deepEqual(trial.map(t=>t.stream),paths.map(t=>t.stream))
  for(const [j,t] of trial.entries()){
    const prior=paths[j]
    assert.equal(t.combat,prior.combat)
    if(prior.win)assert.ok(t.win&&prior.hash===t.hash,'Changed protected victory')
  }
  return count(trial)-count(paths)
}
export async function run({until=4,threads=4,verify=false}={}){
  assert.ok(Number.isSafeInteger(until)&&until>0)
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=8)
  const release=verify?()=>{}:lock(folder)
  try{
    const boards=await prepare()
    const progress=()=>boards.map(t=>({id:t.id,program:t.program,paths:t.paths.map(small)}))
    const config={source,version:revision(),streams,initial:progress()}
    write(folder,'config',config,verify)
    let parent=digest(config)
    for(let step=1;step<=until;step++){
      const proposals=boards.map(({program,paths,history,origin})=>
        count(paths)===paths.length?null:select({program,paths,history,step,origin}))
      const jobs=[]
      const moves=proposals.map((proposal,i)=>{
        if(!proposal)return null
        const board=boards[i],{program}=proposal
        const indices=board.paths.map(t=>{
          if(agrees(program,t))return -1
          assert.ok(!t.win)
          return jobs.push(item(board,program,t))-1
        })
        assert.ok(indices.some(k=>k!==-1))
        board.history.push(program)
        return {proposal,indices}
      })
      const plan={step,parent,moves}
      write(folder,'plan-'+step,plan,verify)
      const opts={threads,verify:verify||existsSync(join(folder,'round-'+step+'.json'))}
      const games=await play(jobs,'games',opts)
      const review=[],accepted=[]
      const trials=moves.map((move,i)=>{
        if(!move)return null
        const {proposal,indices}=move,board=boards[i]
        const result=indices.map((k,j)=>k<0?board.paths[j]:games[k])
        const gain=score(board.paths,result)
        if(gain){
          accepted.push(i)
          for(const t of result)review.push(item(board,proposal.program,t))
        }
        // A reused trajectory belongs to its original program until replay.
        return {gain,paths:result.map(small)}
      })
      const checked=await play(review,'confirm',opts)
      for(const [j,i] of accepted.entries()){
        const board=boards[i],{program}=moves[i].proposal
        const actual=checked.slice(j*streams.length,(j+1)*streams.length)
        for(const [k,g] of actual.entries()){
          const {link,...fresh}=small(g),{link:prior,...expected}=trials[i].paths[k]
          assert.deepEqual(fresh,expected)
          if(moves[i].indices[k]>=0)assert.equal(link,prior)
        }
        assert.equal(score(board.paths,actual),trials[i].gain)
        board.paths=actual
        board.program=program
      }
      const wins=boards.map(t=>count(t.paths)-1)
      const summary={step,total:wins.reduce((n,t)=>n+t,0),wins,games:jobs.length,verified:checked.length,
        improved:accepted.map(i=>boards[i].id),unresolved:boards.filter((_,i)=>!wins[i]).map(t=>t.id)}
      const book={...summary,parent,plan:digest(plan),trials,incumbents:progress()}
      write(folder,'round-'+step,book,verify)
      parent=digest(book)
      console.log(JSON.stringify(summary))
    }
    return {boards,parent}
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['until','threads'])if(v[k])v[k]=Number(v[k])
  await run(v)
}
