import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {compress} from './mistvale-evolution-jobs.mjs'
import {digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {action,decide} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {live} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {game,audit,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {opportunity,driver,player} from './mistvale-evolution-inlet-rung-policy.mjs'
import {proposal,label} from './mistvale-evolution-inlet-rung-learn.mjs'
const eq=assert.deepEqual
const edits=(item,k)=>item.one.orders[k].filter(t=>t.stage==='command/rung')
function match(rt,dir,ticket,seat,arm,opts,mode){
  const {m,weights:{model}}=ticket,key=digest(ticket),file=path(dir,m,seat,arm)
  const control=seat===null,verify=mode==='verify'||mode==='replay'
  const play=()=>control?game(rt,m):game(rt,m,seat,(build,params)=>driver(build,params,opts),model)
  const create=!existsSync(file)
  if(create){
    assert.ok(!verify)
    const one=play(),receipt=audit(rt,m,one,seat)
    const request=digest([key,m.i,m.terrain,seat,arm])
    compress(file,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const item=verified(dir,key,m,seat,arm)
  if(!create)eq(audit(rt,m,item.one,seat),item.receipt)
  if(mode==='replay')eq(digest(play()),digest(item.one))
  return {item,play}
}
function first(rt,m,data,seat,model){
  return replay(rt.M,rt.mask,m,data,(k,r,a)=>k===seat&&r<=21&&a.kind==='attack',
    (v,a,offset)=>{
      const e=decide(rt.M,v,a),k=e&&live(model,v.config,e)
      if(k)return {offset,k,prior:a,action:action(e,k),round:v.round}
    })
}
function scan(rt,m,seat,parent,level){
  const prev=edits(parent,seat).at(-1),events=[]
  replay(rt.M,rt.mask,m,parent.one.data,(k,r,a)=>k===seat&&(!!prev||r>21)&&a.kind==='attack',
    (v,a,offset)=>{
      if(prev&&offset<=prev.offset)return
      const t=opportunity(rt.M,v,a,prev,level)
      if(t)events.push({offset,...t})
    })
  return events
}
export function check(parent,child,seat,t,level){
  const p=parent.one.data,d=child.one.data
  eq(divergence(p,d,seat),t.offset)
  verifyPrefix(p,d,seat,t,t.action)
  const record={k:t.k,prior:t.prior,action:t.action,round:t.round,level,offset:t.offset,stage:'command/rung'}
  eq(edits(child,seat),[...edits(parent,seat),record])
  eq(child.receipt.repairs,0)
}
export function runMap(rt,dir,ticket,mode,stop){
  const {m,weights}=ticket,rows=[],labels=[],verify=mode==='verify'||mode==='replay'
  const ref=match(rt,dir,ticket,null,'control',null,mode).item
  const baseline=ref.one.data
  for(const seat of m.seats){
    if(stop())return
    const b=terminal(baseline,seat),a=first(rt,m,baseline,seat,weights.model)
    let parent=ref
    if(a){
      const {item,play}=match(rt,dir,ticket,seat,'single',{cap:0},mode)
      check(parent,item,seat,a,0)
      if(!verify&&improves(b,terminal(item.one.data,seat)))eq(digest(play()),digest(item.one))
      parent=item
    }
    const row={seat,i:m.i,b,control:ref.link,first:a,single:terminal(parent.one.data,seat),singleLink:parent.link,steps:[]}
    for(const level of [1,2]){
      const y=terminal(parent.one.data,seat),events=scan(rt,m,seat,parent,level)
      const todo=proposal(events,y,weights)
      const step={b:y,from:parent.link,level,opportunities:events.length,events:digest(events),trials:[]}
      row.steps.push(step)
      let next=null
      for(const t of todo){
        if(stop())return
        const {position,k}=t,arm='step-'+level+'-'+position+'-'+k
        const opts=t.live?{cap:level}:{cap:level,override:{level,position,k}}
        const {item,play}=match(rt,dir,ticket,seat,arm,opts,mode)
        check(parent,item,seat,t,level)
        const z=terminal(item.one.data,seat)
        if(!verify&&improves(y,z))eq(digest(play()),digest(item.one))
        const trial={...t,arm,link:item.link,y:z}
        step.trials.push(trial)
        labels.push(label(trial,y,m,seat,level))
        if(t.live){assert.ok(!next);next=item}
      }
      if(!next)break
      parent=next
    }
    // A fresh, uncapped controller has no access to any archive. Include
    // abstentions and seats with no opportunities in this equality check.
    if(!verify||mode==='replay'){
      const actual=game(rt,m,seat,player,weights.model)
      eq(digest(actual),digest(parent.one),'Live policy did not reproduce the collected prefix')
    }
    row.end=terminal(parent.one.data,seat)
    row.link=parent.link
    row.changes=edits(parent,seat).length
    save(dir,'seat-'+seat,row,verify);rows.push(row)
    console.log(m.i,seat,row.changes,row.steps.map(s=>s.trials.length),b.win,row.single.win,row.end.win)
  }
  return {rows,labels,baseline:baseline.trace.length}
}
