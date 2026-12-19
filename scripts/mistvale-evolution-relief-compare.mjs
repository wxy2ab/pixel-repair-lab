import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {setup as prior} from './mistvale-evolution-relief-adjust.mjs'
import {axis} from './mistvale-evolution-relief-axis.mjs'

const revision=version([import.meta.url,'mistvale-evolution-relief-axis.mjs'])
const methods=['pressure','flank']
export function rank(memory,players,search){
  function value(k){
    const t=memory[players]?.[k]
    if(!t)return search?1/3000:0
    return search?(t.rescues+1)/(t.actions+3000):(t.wins-t.previous)/(t.n+10)
  }
  const [k]=methods.slice().sort((a,b)=>value(b)-value(a))
  return search||value(k)>0?k:'budget'
}
export function fit(memory,block){
  assert.equal(new Set(block.map(t=>t.terrain)).size,1)
  const next=structuredClone(memory)
  for(const t of block){
    const sizes=next[t.players]??={}
    for(const m of methods){
      const a=sizes[m]??={wins:0,previous:0,rescues:0,n:0,actions:0}
      const result=t[m].score
      a.wins+=Number(result.win)
      a.previous+=Number(t.budget.score.win)
      a.rescues+=Number(result.win&&!t.budget.score.win)
      a.actions+=result.actions
      a.n++
    }
  }
  return next
}
function simulate(M,src,model,k){
  const {proof,env}=src,repairs=[],log=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,env.config.policy)
    return checked(M,team,axis(M,team,model,k,log),t=>repairs.push(t))
  })
  return {data,log,repairs}
}
export function report(log){
  const n=f=>log.filter(f).length,win=m=>n(t=>t[m].score.win)
  return {n:log.length,eligible:n(t=>t.pressure.assignment),changed:n(t=>t.pressure.score.hash!==t.flank.score.hash),
    budget:win('budget'),pressure:win('pressure'),flank:win('flank'),learned:n(t=>t[t.live].score.win),
    first:n(t=>t[t.search].score.win&&!t.budget.score.win),
    either:n(t=>(t.pressure.score.win||t.flank.score.win)&&!t.budget.score.win),
    pressureOnly:n(t=>t.pressure.score.win&&!t.flank.score.win),flankOnly:n(t=>!t.pressure.score.win&&t.flank.score.win)}
}
export function run({count=Infinity,verify=false}={}){
  assert.ok(count===Infinity||Number.isInteger(count)&&count>0)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=prior(),path=join(db.dir,'33')
  const source=read(join(path,'summary.json')),a=read(join(path,'attempts.json'))
  assert.equal(digest(db.plan),source.key)
  assert.equal(source.attempts,digest(a))
  const jobs=a.filter(t=>t.players>2),groups=[...Map.groupBy(jobs,t=>t.terrain).values()]
  assert.equal(jobs.length,51)
  const plan={revision,source:digest(source),jobs:jobs.map(t=>t.id),methods,model:db.plan.model}
  const key=digest(plan),dir=join(db.dir,'compare',key)
  const byId=new Map(db.rows.map(t=>[t.i+'/'+t.seat,t]))
  const M=runtime(),get=input(),release=verify?()=>{}:lock(dir),undo=installKnownForts(M)
  const log=[]
  let memory={}
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({dir,total:groups.length}))
    for(const [j,group] of groups.slice(0,count).entries()){
      const block=[]
      for(const {id,players,terrain,choices} of group){
        const t=byId.get(id),src=get(t),{proof,env}=src
        assert.deepEqual([proof.row.i,proof.row.seat,proof.row.terrain,proof.row.split,proof.row.rival],
          [t.i,t.seat,terrain,'search','v1312'])
        const search=rank(memory,players,true),live=rank(memory,players,false)
        const pair={id,players,terrain,budget:choices.budget,search,live}
        const history=[]
        for(const k of [search,methods.find(m=>m!==search)]){
          const request=digest([key,proof,env.config.policy,k]),folder=join(dir,k),name=t.i+'-'+t.seat
          const file=join(folder,name+'.json.gz')
          if(!existsSync(file)){
            assert.ok(!verify)
            const game=simulate(M,src,db.model,k)
            compress(file,{request,game,link:digest([request,game])})
          }
          const {request:stored,game,link}=packed(file)
          assert.equal(stored,request)
          assert.equal(link,digest([request,game]))
          const score=terminal(game.data,t.seat),picked=game.log.find(t=>t.assignment!=null)
          const before=game.data.trace.filter(t=>!picked||t[1]<picked.round)
          history.push(digest([picked?.bids??[],picked?.round??null,before]))
          if(!picked)assert.deepEqual(score,pair.budget.score)
          let proofOfWin=null
          if(score.win){
            proofOfWin=evidence(t,proof,'axis-'+k,file,link,game.data,score)
            if(verify||!existsSync(join(folder,name+'.json')))assert.deepEqual(simulate(M,src,db.model,k),game)
            write(folder,name,{request,link,proofOfWin},verify)
          }
          pair[k]={link,assignment:picked?.assignment??null,round:picked?.round??null,score,proofOfWin}
        }
        assert.equal(history[0],history[1])
        if(pair.pressure.assignment)assert.notEqual(pair.pressure.assignment,pair.flank.assignment)
        pair.prefix=history[0]
        block.push(pair)
      }
      memory=fit(memory,block)
      log.push(...block)
      const location=join(dir,String(j+1)),stats=report(log)
      write(location,'attempts',log,verify)
      write(location,'summary',{key,hash:digest(log),stats,memory},verify)
      console.log(JSON.stringify({block:j+1,...stats}))
    }
  }finally{undo();release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'}}})
  run({count:Number(v.count??Infinity),verify:v.verify})
}
