// Apply the paired search optimizer to the remaining leader games.
// No transfer of a map, command or counterfactual label from the pilot.
// Search only until a first win. Charge full actions for each attempt.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {axis} from './mistvale-evolution-relief-axis.mjs'
import {rank} from './mistvale-evolution-relief-compare.mjs'
import {setup} from './mistvale-evolution-relief-adjust.mjs'
const revision=version([import.meta.url,'mistvale-evolution-relief-compare.mjs','mistvale-evolution-relief-axis.mjs'])
const folder=join(root,'training/mistvale/evolution')
const id=t=>t.i+'/'+t.seat
const catalog='30e89f8ddddc99b745225146cf9a527f9789204626ac505f2dc52ded672a8122',compare='dc6594e199da63abb63930c2e26dbd529ea62e5bcb2325d428a9ae77f0730502'
export function warm(previous){
  return Object.fromEntries(Object.entries(previous).map(([n,v])=>[n,Object.fromEntries(
    Object.entries(v).map(([k,s])=>[k,{rescues:s.rescues,actions:s.actions}]))]))
}
export function update(memory,block){
  assert.equal(new Set(block.map(t=>t.terrain)).size,1)
  const next=structuredClone(memory)
  for(const t of block){
    assert.equal(t.attempts[0].k,rank(memory,t.players,true))
    assert.ok(t.attempts.length<=2&&new Set(t.attempts.map(a=>a.k)).size===t.attempts.length)
    for(const [j,a] of t.attempts.entries()){
      if(j)assert.equal(t.attempts[j-1].score.win,false)
      const state=next[t.players][a.k]
      state.actions+=a.score.actions
      state.rescues+=Number(a.score.win)
    }
  }
  return next
}
function play(M,src,model,k){
  const log=[],repairs=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    return checked(M,team,axis(M,team,model,k,log),t=>repairs.push(t))
  })
  return {data,log,repairs}
}
export function design(){
  const db=setup(),path=join(folder,'relief/catalog',catalog)
  const meta=read(join(path,'summary.json')),rows=read(join(path,'rows.json'))
  const train=join(db.dir,'compare',compare)
  const prior=read(join(train,'24/summary.json')),cases=read(join(train,'24/attempts.json'))
  assert.equal(prior.key,compare)
  assert.equal(digest(read(join(train,'plan.json'))),compare)
  assert.equal(prior.hash,digest(cases))
  assert.equal(meta.key,catalog)
  assert.equal(digest(read(join(path,'plan.json'))),catalog)
  assert.equal(digest(rows),meta.hash)
  const split=read(join(path,'paired.json'))
  assert.equal(meta.paired,digest(split))
  const used=new Set([...split,...cases,...db.groups.flat()].map(t=>t.terrain).filter(Boolean))
  const attempts=read(join(folder,'relief/ledger/7151c09c88806da0f7eebe69e79aababd55464378f3a515f59361821589e6e4c/attempts.json'))
  assert.equal(digest(attempts),read(join(folder,'relief/ledger/7151c09c88806da0f7eebe69e79aababd55464378f3a515f59361821589e6e4c/summary.json')).attempts)
  const pilot=new Set(['432/1','483/1','420/1','390/1','381/1'])
  for(const t of rows)if(pilot.has(id(t)))used.add(t.terrain)
  const jobs=rows.filter(t=>!t.score.win&&!used.has(t.terrain)&&t.players>2&&
    attempts.find(q=>q.id===id(t))?.group===t.players+'/leaders')
  const groups=[...Map.groupBy(jobs,t=>t.terrain).values()]
  assert.equal(jobs.length,30)
  assert.equal(groups.length,25)
  const initial=warm(prior.memory)
  const plan={revision,catalog,meta:digest(meta),prior:digest(prior),initial,adjust:digest(db.plan),jobs:groups.map(a=>a.map(id)),
    rule:'first by earlier rescues per action, second direction on an actual choice and a loss, update after entire board'}
  return {dir:join(folder,'relief/next',digest(plan)),rows,plan,groups,model:db.model}
}
export function run(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,plan,rows,groups,model}=design(),stamp=digest(plan),get=input(),M=runtime()
  const release=verify?()=>{}:lock(dir),undo=installKnownForts(M),log=[]
  try{
    let learned=plan.initial
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({dir,boards:groups.length}))
    for(const [i,group] of groups.entries()){
      const block=[]
      for(const t of group){
        const {players,seat,terrain}=t,src=get(t),{proof,env}=src
        assert.deepEqual([proof.row.split,proof.row.rival,proof.row.seat,proof.row.i,proof.row.terrain,
          proof.row.config.victory],['search','v1312',seat,t.i,terrain,'leaders'])
        const first=rank(learned,players,true),attempts=[]
        for(const k of [first,first==='pressure'?'flank':'pressure']){
          const request=digest([stamp,proof,env.config.policy,k]),name=t.i+'-'+seat
          const path=join(dir,k),file=join(path,name+'.json.gz')
          if(!existsSync(file)){
            assert.ok(!verify)
            const game=play(M,src,model,k)
            compress(file,{request,game,link:digest([request,game])})
          }
          const {game,request:stored,link}=packed(file)
          assert.equal(stored,request)
          assert.equal(digest([request,game]),link)
          const {data}=game,score=terminal(data,seat),pick=game.log.find(a=>a.assignment)
          assert.equal(data.terrain,terrain)
          const prefix=pick?digest([pick.bids,pick.round,data.trace.filter(t=>t[1]<pick.round)]):null
          if(attempts.length){
            assert.equal(prefix,attempts[0].prefix)
            assert.notEqual(pick.assignment,attempts[0].assignment)
          }
          attempts.push({k,score,link,prefix,assignment:pick?.assignment??null})
          if(score.win){
            const win=evidence(t,proof,'next-'+k,file,link,data,score)
            if(verify||!existsSync(join(path,name+'.json')))assert.deepEqual(play(M,src,model,k),game)
            write(path,name,{request,link,win},verify)
            Object.assign(t,win)
            break
          }
          if(!pick)break
        }
        block.push({id:id(t),terrain,players,attempts})
      }
      learned=update(learned,block)
      log.push(...block)
      const path=join(dir,String(i+1)),s=summary(rows)
      const attempts=log.flatMap(t=>t.attempts)
      const report={n:log.length,attempts:attempts.length,first:log.filter(t=>t.attempts[0].score.win).length,
        found:attempts.filter(t=>t.score.win).length,actions:attempts.reduce((n,t)=>n+t.score.actions,0)}
      assert.equal(s.won,478+report.found)
      write(path,'attempts',log,verify)
      write(path,'rows',rows,verify)
      write(path,'summary',{key:stamp,hash:digest(rows),log:digest(log),...s,learned,report},verify)
      console.log(JSON.stringify({board:i+1,won:s.won,complete:s.complete,...report}))
    }
  }finally{undo();release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
