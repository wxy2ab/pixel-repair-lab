// Improve a saved trajectory repeatedly. A branch may use a snapshot
// only inside its original engine instance. Its portable representation
// contains the opening and edit schedule, never simulation state.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {root as grid} from './mistvale-evolution-inlet-grid.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {arena} from './mistvale-evolution-inlet-revisit-game.mjs'
import {fit,improves,propose,amend} from './mistvale-evolution-inlet-revisit-rank.mjs'

const parent='eda6e32771cfb0223d896f862885abb12af83ea1fac413c1cf5eec1bdfec649a'
const origin=join(home,'salvo',parent)
const revision=version([...sources('mistvale-evolution-inlet-revisit.mjs')])
const root=join(home,'revisit',revision)
const count=(ts,f)=>ts.filter(f).length
function audit(M,folder,key,map,seat,arm,one,verify){
  const file=path(folder,map,seat,arm)
  if(!existsSync(file)){
    assert.ok(!verify&&one)
    const request=digest([key,map.i,map.terrain,seat,arm]),receipt=check(M,map,one,seat)
    compress(file,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const item=verified(folder,key,map,seat,arm)
  if(one)assert.equal(digest(one),digest(item.one))
  if(verify)assert.deepEqual(check(M,map,item.one,seat),item.receipt)
  const data=item.one.data
  assert.deepEqual([data.repairs,data.combat,item.receipt.repairs],[[],map.combat,0])
  return item
}
function search(M,mask,t,map,model,folder,key,verify){
  const {index,seat,i,group,arm}=t
  const start=verified(origin,parent,map,seat,'focus')
  assert.deepEqual([start.link,terminal(start.one.data,seat),start.one.data.combat],[t.focus.link,t.focus.y,map.combat])
  const env=arena(M,mask,map,seat,group,arm)
  const before=t.focus.y,attempts=[],hits=[]
  let best=before,link=start.link
  try{
    let champion=env.rollout()
    assert.deepEqual(champion.one.data,start.one.data)
    const initial=champion.points.length
    if(initial){
      const point=champion.points.at(-1)
      const replay=env.rollout(champion,point,[])
      assert.deepEqual(replay.one,champion.one)
    }
    const seen=new Set([best.hash])
    for(let j=0;j<6;j++){
      const a=propose(model,champion.points,best,attempts,champion.edits)
      if(!a)break
      const point=champion.points.find(p=>p.round===a.round)
      const edits=amend(champion.edits,a)
      const branch=env.rollout(champion,point,edits)
      const label='try'+(j+1)
      const r=audit(M,folder,key,map,seat,label,branch.one,verify)
      const after=terminal(branch.one.data,seat)
      const changed=best.hash!==after.hash
      const accepted=improves(best,after)
      const prior=champion.one.data.trace,next=branch.one.data.trace
      let k=point.offset
      while(k<prior.length&&k<next.length&&JSON.stringify(prior[k])===JSON.stringify(next[k]))k++
      if(changed)assert.deepEqual(prior[k].slice(0,2),[seat,point.round])
      else assert.equal(k,prior.length)
      const first=changed?{command:k+1,was:prior[k][2],now:next[k][2]}:null
      const row={index,i,seat,label,...a,edits,from:link,link:r.link,first,offset:point.offset,
        before:best,after,cost:branch.cost,newTrace:!seen.has(after.hash),accepted}
      attempts.push(row)
      seen.add(after.hash)
      write(folder,label,row,verify)
      console.log(JSON.stringify({i,seat,label,round:a.round,method:a.method,changed,accepted,
        win:after.win,rounds:after.rounds,losses:after.losses,cost:branch.cost}))
      if(accepted){
        champion=branch
        link=r.link
        best=after
        hits.push(label)
      }
    }
    if(hits.length){
      const again=env.rollout(null,null,champion.edits)
      assert.deepEqual(again.one,champion.one)
    }
    return {index,i,seat,group,arm,before,after:best,link,edits:champion.edits,initial,attempts,hits,
      actions:attempts.reduce((n,a)=>n+a.after.actions,0),suffix:attempts.reduce((n,a)=>n+a.cost,0)}
  }finally{env.close()}
}
export function totals(rows){
  const attempts=rows.flatMap(t=>t.attempts)
  return {seats:rows.length,winsBefore:count(rows,t=>t.before.win),wins:count(rows,t=>t.after.win),
    rescued:count(rows,t=>!t.before.win&&t.after.win),better:count(rows,t=>t.before.win&&t.hits.length),
    multiple:count(rows,t=>t.hits.length>=2),tried:attempts.length,newTraces:count(attempts,t=>t.newTrace),
    accepted:count(attempts,t=>t.accepted),actions:rows.reduce((n,t)=>n+t.actions,0),
    suffix:rows.reduce((n,t)=>n+t.suffix,0)}
}
export function run(mode){
  assert.ok(['train','verify'].includes(mode))
  const verify=mode==='verify'
  const plan=get(origin,'plan'),rows=get(origin,'rows'),summary=get(origin,'summary')
  assert.deepEqual([digest(plan),plan.split,summary.hash,summary.key,rows.length],[parent,'search',digest(rows),parent,10])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),release=verify?()=>{}:lock(root)
  try{
    const history=[],done=[]
    let chain=revision
    console.log(JSON.stringify({revision,parent,mode}))
    for(const t of rows){
      const {i,index,seat,group}=t,stamp=get(grid,'batch-'+index),s=plan.inputs.find(p=>p.index===index)
      assert.deepEqual(s.stamp,stamp)
      const p=get(join(grid,String(index),stamp.grid),'plan')
      assert.deepEqual([digest(p),p.config.split,p.index],[stamp.grid,'search',index])
      const m=p.maps.find(m=>m.i===i)
      const map={...m,combat:verified(origin,parent,m,seat,'focus').one.data.combat}
      const model=fit(history,index)
      const spec={parent,revision,i,index,seat,group,chain,stamp,split:'search',model,budget:6}
      const key=digest(spec),folder=join(root,String(index),key),name='batch-'+index
      const closed=existsSync(join(root,name+'.json'))
      write(folder,'plan',spec,verify||closed)
      const row=closed&&!verify?get(folder,'row'):search(M,mask,t,map,model,folder,key,verify)
      write(folder,'row',row,verify||closed)
      history.push(...row.attempts)
      done.push(row)
      const report={index,key,hash:digest(row),totals:totals(done)}
      write(root,name,report,verify||closed)
      chain=digest(report)
      console.log(JSON.stringify(report))
    }
    write(root,'summary',{chain,totals:totals(done),next:fit(history,194)},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(process.argv.includes('--verify')?'verify':'train')
