// SEARCH only. Reuse authentic receipts. When the delay experiment ran
// only part of a panel, run remaining alternatives from R1 and require
// the same public prefix up to the R5 action.
import assert from 'node:assert/strict'
import {existsSync,statfsSync} from 'node:fs'
import {join} from 'node:path'
import {compress} from './mistvale-evolution-jobs.mjs'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {audit,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {source,control,start} from './mistvale-evolution-inlet-lance-control.mjs'
import {root as market} from './mistvale-evolution-inlet-lance-market-loop.mjs'
import {root as pair} from './mistvale-evolution-inlet-lance-pair-direct.mjs'
import {root as fill,read,order} from './mistvale-evolution-inlet-lance-harbor-fill.mjs'
import {root as delay,compete,trialPolicy} from './mistvale-evolution-inlet-lance-delay-arena.mjs'
import {menu,eligible} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {projectMap} from './mistvale-evolution-inlet-lance-harbor-shadow.mjs'

const eq=assert.deepEqual
const dir=(d,j)=>join(d,'map-'+j)
const sealed=(d,j)=>existsSync(join(d,'closed-'+j+'.json'))
export const lanes=[{name:'opening',d:fill,start:0,end:96},{name:'contact',d:delay,start:96,end:360}]
export const ready=({d},i)=>sealed(d,i)
function sample(rt,m,ref,seat,view,point){
  const p=projectMap(rt,m,ref.data,[seat]).get(seat)
  eq([p.offset,p.prefix],[point.offset,point.prefix])
  assert.ok(p.x&&eligible(view))
  return {seat,view,x:p.x,prefix:p.prefix,offset:p.offset}
}
function opening(rt,i,j,src,s){
  const panel=read(i),{seat,view,results}=panel,{m}=src
  eq([panel.j,panel.terrain,panel.stamp],[j,m.terrain,digest(s)])
  if(!view?.now)return []
  const file=dir(fill,j),{proof,point}=get(file,'panel')
  const {origin,link}=proof.base
  let ref
  if(origin==='control'){
    ref=control(src)
    eq(src.rows[seat].control,link)
  }else{
    assert.ok(origin==='fill'||origin==='upstream')
    const d=origin==='fill'?file:dir(j<start?market:pair,j)
    const item=verified(d,digest(get(d,'ticket')),m,seat,'base')
    eq(item.link,link)
    ref=item.one
  }
  eq(terminal(ref.data,seat),results.base)
  // An early economic purchase cannot be undone at R5. These triples
  // teach the common-prefix model but do not count towards play or search.
  const live=eligible(view)
  const v=live?view:{...view,incumbent:'base'}
  return [{...sample(rt,m,ref,seat,v,point),live,parent:results[v.incumbent],original:view.incumbent,
    outcome:(a)=>({y:results[a],link:proof[a].link,added:false})}]
}
function contact(rt,j,src,s){
  if(!s.data)return []
  const {m}=src,file=dir(delay,j),t=get(file,'ticket')
  eq([digest(t),t.m,t.stamp,t.chain,t.j],[s.data.key,m,src.stamp,s.chain,j])
  const ref=control(src)
  return t.views.flatMap((v,seat)=>{
    if(!eligible(v))return []
    const b=v.incumbent,parent=src.rows[seat].b
    eq([ref.openings[seat],terminal(ref.data,seat)],[b,parent])
    function outcome(arm,d,key,verify){
      if(arm===b)return {y:parent,link:src.rows[seat].control,added:false}
      const q=get(file,'rows')
      eq(digest(q),s.data.rows)
      const old=q.rows[seat].trials.find(t=>t.arm===arm)
      const target=old?file:d,id=old?s.data.key:key,dest=path(target,m,seat,arm)
      if(!existsSync(dest)){
        assert.ok(!old&&!verify)
        const disk=statfsSync(target)
        assert.ok(disk.bavail*disk.bsize>5*1024**3)
        const one=compete(rt,m,seat,trialPolicy(arm,{})),receipt=audit(rt,m,one,seat)
        const request=digest([id,m.i,m.terrain,seat,arm])
        compress(dest,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const {one,link,receipt}=verified(target,id,m,seat,arm)
      eq([receipt.repairs,one.data.repairs],[0,[]])
      if(verify)eq(audit(rt,m,one,seat),receipt)
      const {c,x,incumbent,now,offset,prefix}=v
      eq(one.delay,{stage:'routing',window:'delay',round:5,c,x,incumbent,now,arm})
      eq([one.data.trace[offset].slice(0,2),digest(one.data.trace.slice(0,offset))],[[seat,5],prefix])
      const off=divergence(ref.data,one.data,seat)
      assert.ok(off===null||off>=offset)
      const y=terminal(one.data,seat)
      if(old)eq({arm,link,y,off},old)
      return {y,link,added:!old}
    }
    return [{...sample(rt,m,ref,seat,v,v),live:true,parent,original:b,outcome}]
  })
}
export function collect(rt,lane,i){
  const {d,start:a,end}=lane
  assert.ok(i>=a&&i<end)
  const j=d===fill?order[i]:i,src=source(j),{m}=src
  const s=get(d,'closed-'+i)
  const prev=i===a?get(d,'plan'):get(d,'closed-'+(i-1))
  eq([s.j,s.chain,s.stamp,m.i],[j,digest(prev),src.stamp,468000+j])
  const seats=d===fill?opening(rt,i,j,src,s):contact(rt,j,src,s)
  return {i,j,stamp:digest(s),terrain:m.terrain,seats}
}
