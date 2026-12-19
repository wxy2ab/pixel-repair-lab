import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {barrage} from './mistvale-evolution-cairn-damage.mjs'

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


const root=join(home,'..'),folder=join(root,'inlet-dawn')
const problems='cb2919996b2e028e68bcb8dff3ad442c2f1eab1d67f56cb0ac297f91c38e4631'
const same=t=>t.i===3625&&t.seat===2
function input(previous){
  const src=join(root,'inlet/problems',problems),p=get(src,'plan')
  const rows=get(src,'rows'),issue=rows.find(t=>t.map===3625&&t.seat===2)
  assert.deepEqual([digest(p),digest(rows)],[problems,get(src,'summary').hash])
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
  assert.ok(menu.length&&menu.length+used<=16)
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
      wins:wins.map(t=>t.arm),added:best?['3625/2']:[],pending:best?[]:['3625/2'],repairs:0}
    write(dir,'rows',rows,closed)
    write(dir,'winners',wins,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{mask.close();restore();done()}
}


function available(t){
  return !t.acted&&t.type!=='leader'&&t.hp>0&&!t.guard&&!t.transport&&!t.z
}
function order(P,s,c,u,target,v,q){
  const r=c.range.get(u)
  if(P.distance(u,target)>u.mp+r.reach)return
  const options=[u,...(u.mp?P.moves(v,u.id,false):[])]
  let best
  for(const p of options){
    if(p.z||!P.inReach(s,p,target,r.reach)||p!==u&&P.defensePreview(s,u,p)?.failed)continue
    const at=u===p?u:{...u,x:p.x,y:p.y}
    for(const [attack,w] of r.attacks.entries()){
      if(P.distance(at,target)>w.reach||p===u&&!P.preview(s,u.id,target.id,attack))continue
      const f=barrage(P,s,at,target,attack,target.type==='leader'?1:0)
      const score=62*f.kill+f.dealt-8*f.loss-.12*f.taken+.1*(u===p)
      if(!best||score>best.score)best={score,attack,p}
    }
  }
  return best
}
// A fast raider can traverse several ranges by using elixirs. Rank its side by public weapon damage and assess the cost of reaching it.
export function hunt(M,ctx,original,q){
  const P=masked(visible(M)),d=P.distance,{item,craft,move,build,lesson}=P.v11Orders
  let focus,actor,side,routed=false
  return live=>{
    const round=live.round
    if(round<q.start||round>q.go+3||routed)return original(live)
    let driver,steps=0,moved=false,doses=0,shots=0
    function step(v){
      const s=P.v4Visible(v)
      if(!s.units.some(t=>t.hp>0&&!t.side&&t.type==='leader'))return
      const c=P.v7Context(s),{range,chief}=c
      const hostile=c.foes.filter(t=>t.side>0&&t.hp>0&&!t.guard&&!t.z)
      if(!side){
        const value=t=>{
          const r=range.get(t)
          return Math.max(...r.attacks.map(a=>(a.damage+3)*(a.strikes+1)+4*a.damage))+r.reach
        }
        const threat=hostile.filter(t=>t.type!=='leader'&&range.get(t).reach>=3).sort((a,b)=>value(b)-value(a))[0]
        if(!threat)return
        side=threat.side
        focus=q.direct?null:threat.id
      }
      const target=hostile.find(t=>t.id===focus)??hostile.find(t=>t.side===side&&t.type==='leader')
      if(!target){routed=true;return}
      if(target.id!==focus){focus=target.id;actor=undefined}
      function value(t){
        const r=range.get(t),gap=d(t,target)
        if(q.raider==='fast')return 8*r.mp-gap
        if(q.raider==='rear')return 12*r.reach+1.2*r.mp-.35*gap-2*d(t,chief)
        return 20*r.reach+2*r.mp-gap
      }
      if(actor&&!c.line.some(t=>t.id===actor))actor=undefined
      actor??=c.line.filter(available).sort((a,b)=>value(b)-value(a))[0]?.id
      const u=c.line.find(t=>t.id===actor&&t.hp>0)
      if(!u){actor=undefined;return}
      const supply=(k,op='use')=>P.usable(s,u,k)?item(u,k,op):!s.bag[k]&&craft(s,k)
      if(round<q.go){
        if(moved)return
        moved=true
        // Cut across the visible approach. Stop in our half of the corridor.
        return approach(P,v,c,u,target,Math.ceil(d(chief,target)*q.gate),0)
      }
      if(u.acted)return shots>0&&shots<3&&P.inReach(s,u,target,range.get(u).reach)&&supply('skyhorn')
      const pool=s.commands?.[0]
      const shot=order(P,s,c,u,target,v,q)
      if(shot){
        const boost=pool&&!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length&&
          {kind:'order',order:'charge',id:u.id}
        const a=boost||q.school&&(build(s,'academy',2)||lesson(s,u,'flurry'))||
          q.forge&&!u.gear&&(build(s,'forge',2)||supply('prism','equip'))||
          !u.tonic&&supply('hawkbrew')
        if(a)return a
        if(shot.p!==u)return move(u,shot.p)
        shots++
        return {kind:'attack',id:u.id,target:target.id,attack:shot.attack}
      }
      if(!moved&&u.mp){
        moved=true
        const a=approach(P,v,c,u,target,0,0)
        if(a)return a
      }
      if(doses<7&&u.mp<range.get(u).mp){
        const a=supply('elixir')
        if(a?.kind==='use'){doses++;moved=false}
        return a
      }
    }
    return {next(v=live){
      if(!driver&&steps++<65){
        const action=step(v)
        if(action){
          ctx.notify({stage:'dawn',action,actor,focus,round,shots,doses})
          return action
        }
      }
      driver??=original(v)
      return driver.next(v)
    }}
  }
}
const choices=[
  {name:'flurry',start:4,go:5,raider:'bow',gate:.45,school:true},
  {name:'double',start:4,go:5,raider:'bow',gate:.45},
  {name:'reserve',start:4,go:5,raider:'rear',gate:.45,school:true},
  {name:'raid',start:3,go:5,raider:'bow',gate:.28},
  {name:'chief',start:4,go:5,raider:'bow',gate:.45,direct:true},
  {name:'long',start:3,go:5,raider:'bow',gate:.28,direct:true},
  {name:'post',start:3,go:5,raider:'bow',gate:.28,school:true},
  {name:'after',start:5,go:6,raider:'rear',gate:.45,school:true}
]
if(import.meta.main)search('mistvale-evolution-inlet-dawn-next-pass.mjs',choices,hunt)
