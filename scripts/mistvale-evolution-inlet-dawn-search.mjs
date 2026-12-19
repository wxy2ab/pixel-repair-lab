import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {home,opponent,runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {drive} from './mistvale-evolution-inlet-retry-capital.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {choices,dawn} from './mistvale-evolution-inlet-dawn-policy.mjs'

const root=join(home,'..'),folder=join(root,'inlet-dawn')
const problems='cb2919996b2e028e68bcb8dff3ad442c2f1eab1d67f56cb0ac297f91c38e4631'
const same=t=>t.i===3951&&t.seat===1
function input(previous){
  const src=join(root,'inlet/problems',problems),p=get(src,'plan')
  const rows=get(src,'rows'),issue=rows.find(t=>t.map===3951&&t.seat===1)
  assert.deepEqual([digest(p),digest(rows),issue.distinct,issue.attackedBySix],
    [problems,get(src,'summary').hash,58,56])
  const items=p.sources.map(({folder,hash})=>{
    const r=get(join(root,folder),'rows')
    assert.equal(digest(r),hash)
    return r.find(same)
  })
  assert.deepEqual(items[0].won,[])
  const attempts=items.slice(1).flatMap(t=>t.paid)
  const old=attempts.find(t=>t.q.mode==='gate-reserve')
  const from=join(root,'inlet-retry',old.key),base=get(from,'plan')
  assert.deepEqual([digest(base),base.opponent,base.split],[old.key,opponent,'search'])
  const {map,seat,combat,seen}=base.tasks.find(t=>same({i:t.map.i,seat:t.seat}))
  validate([map],'search')
  const original=verified(from,old.key,map,seat,old.arm)
  assert.deepEqual([original.link,original.one.data.combat,original.receipt.hash],[old.link,combat,old.result.hash])
  const risk=base.risk,fit=join(home,'../cairn/fit',risk),model=get(fit,'model')
  assert.equal(digest(model),get(fit,'summary').model)
  const known=new Set([...seen,...attempts.map(t=>t.result.hash)])
  let used=0
  if(previous){
    const src=join(folder,previous),prior=get(src,'plan'),r=get(src,'rows')
    assert.deepEqual([digest(prior),digest(r),prior.problems,prior.map,prior.seat],[previous,get(src,'summary').hash,problems,map,seat])
    for(const hash of prior.seen)known.add(hash)
    for(const a of r[0].paid)known.add(a.result.hash)
    used=prior.used+r[0].paid.length
  }
  const distinct=attempts.filter(t=>!t.duplicate)
  const grouped=Object.groupBy(distinct,t=>t.report.incoming[0]?.attacker)
  const hits=Object.fromEntries(Object.entries(grouped).map(([id,g])=>[id,g.length]))
  return {model,plan:{problems,issue,hits,opponent,split:'search',engine:environment(),map,seat,combat,old,risk,
    seen:[...known],previous,used}}
}

export function search(script,menu,policy,previous=null){
  const {model,plan}=input(previous)
  const {map,seat,old,combat,seen,used}=plan,{i,index,players}=map
  assert.ok(menu.length&&menu.length+used<=65)
  Object.assign(plan,{revision:version([...sources(script)]),script,menu})
  const key=digest(plan),dir=join(folder,key),known=new Set(seen)
  const closed=process.argv.includes('--verify')||existsSync(join(dir,'summary.json'))
  const done=closed?()=>{}:lock(dir),M=native(),restore=installKnownForts(M),mask=protectedView(M)
  try{
    write(dir,'plan',plan,closed)
    const paid=[]
    for(const q of menu){
      const arm='dawn-'+q.name
      const driver=(P,ctx,base,note)=>policy(P,ctx,drive(P,ctx,base,note,model,old.q),q)
      const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,driver,closed,false)
      const d=one.data,result=terminal(d,seat),report=metrics(M,map,d,seat,arm)
      assert.deepEqual([d.combat,d.repairs,receipt.n,receipt.hash,report.hash],[combat,[],d.trace.length,d.hash,result.hash])
      const interventions=one.orders[seat].filter(t=>t.stage==='command/dawn')
      for(const {offset,round,action} of one.orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
      if(q.name==='reference')assert.deepEqual(result,old.result)
      const repeat=result.win?digest(game(M,mask,map,seat,driver)):null
      if(result.win)assert.equal(repeat,digest(one))
      const duplicate=known.has(result.hash)
      known.add(result.hash)
      const attacks=d.trace.filter(([k,r,t])=>k===seat&&t.kind==='attack').map(([,r,t])=>[r,t.id,t.target])
      paid.push({i,index,players,seat,key,arm,q,link,prior:old.link,result,report,repeat,interventions,attacks,
        duplicate,file:key+'/games/'+[i,seat,arm].join('-')+'.json.gz'})
      console.log(arm,result.win,report.early,report.alive,JSON.stringify(attacks),report.own.map(t=>t.left),duplicate)
    }
    const wins=paid.filter(t=>t.result.win),best=wins[0]??null,rows=[{i,index,seat,players,paid,best}]
    const summary={key,hash:digest(rows),games:paid.length,cumulative:used+paid.length,
      distinct:paid.filter(t=>!t.duplicate).length,commands:paid.reduce((n,t)=>n+t.result.actions,0),
      wins:wins.map(t=>t.arm),added:best?['3951/1']:[],pending:best?[]:['3951/1'],repairs:0}
    write(dir,'rows',rows,closed)
    write(dir,'winners',wins,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{mask.close();restore();done()}
}
if(import.meta.main)search('mistvale-evolution-inlet-dawn-search.mjs',choices,dawn)
