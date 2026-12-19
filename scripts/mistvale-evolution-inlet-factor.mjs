// Matched 2 x 3 study. Compare the same late controller after two
// different four-round openings. Never treat six outcomes as six maps.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {alive,root as grid} from './mistvale-evolution-inlet-grid.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {root as portico} from './mistvale-evolution-inlet-portico.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
const revision=version([...sources('mistvale-evolution-inlet-factor.mjs')])
const root=join(home,'factor',revision)
const plans=['normal','guild','line']
export function spend(trace,seat){
  const a={heroes:0,recruits:0,bonds:0,build:0,trade:0}
  for(const [s,r,v] of trace){
    if(s!==seat||r<5||r>12)continue
    if(v.kind==='hireHero')a.heroes++
    if(v.kind==='recruit')a.recruits++
    if(v.kind==='bond')a.bonds++
    if(v.kind==='economy'&&v.op==='build')a.build++
    if(v.kind==='economy'&&['buy','sell'].includes(v.op))a.trade++
  }
  return a
}
export function difference(t){
  const edge=k=>Number(t[k].guild.win)-Number(t[k].line.win)
  const original=edge('ordinary'),invested=edge('invested')
  return {originalEdge:original,investedEdge:invested,reversal:original*invested===-1,shift:invested-original}
}
function measure(index){
  const name='batch-'+index,seal=get(portico,name),out=join(portico,String(index),seal.key)
  const p=get(out,'plan'),r=get(out,'rows'),stamp=get(grid,name),dir=join(grid,String(index),stamp.grid)
  const plan=get(dir,'plan'),data=get(dir,'rows')
  assert.deepEqual([p.index,digest(p),p.stamp,digest(r),digest(plan),digest(data),p.split],
    [index,seal.key,stamp,seal.hash,stamp.grid,stamp.hash,'search'])
  const rows=r.map(t=>{
    const {i,group,seat}=t,map=plan.maps.find(m=>m.i===i),j=data.findIndex(v=>v.i===i&&v.seat===seat)
    const v={index,i,seat,group,ordinary:{},invested:{}}
    for(const opening of ['ordinary','invested']){
      const ref=opening==='ordinary'?data[j]:t
      let history
      for(const a of plans){
        const old=opening==='ordinary',arm=old&&a==='normal'?'base':a
        const item=old?artifact({plan,dir,grid:stamp.grid},j,arm):verified(out,seal.key,map,seat,arm)
        const d=item.one.data,result=terminal(d,seat)
        assert.deepEqual([item.link,result,d.combat,d.repairs],[ref.links[arm],ref.results[arm],data[j].combat,[]])
        const past=digest(d.trace.filter(row=>row[1]<5))
        history??=past
        assert.equal(past,history)
        v[opening][a]={...result,link:item.link,spend:spend(d.trace,seat),past}
      }
    }
    return {...v,...difference(v)}
  })
  return {index,revision,seal,rows}
}
export function summary(rows){
  const n=f=>rows.filter(f).length
  const wins=k=>Object.fromEntries(plans.map(a=>[a,n(t=>t[k][a].win)]))
  return {seats:rows.length,ordinary:wins('ordinary'),invested:wins('invested'),
    different:n(t=>t.ordinary.normal.past!==t.invested.normal.past),
    reversals:rows.filter(t=>t.reversal).map(t=>t.i+'/'+t.seat)}
}
if(import.meta.main){
  const through=Number(process.argv[2]??210),mode=process.argv[3]?.replace(/^--/,'')??'run'
  assert.ok(Number.isInteger(through)&&through>=192&&through<=210&&['run','follow','verify'].includes(mode))
  const verify=mode==='verify',done=verify?()=>{}:lock(root),all=[]
  try{
    console.log(JSON.stringify({revision,mode,through}))
    for(let i=192;i<=through;i++){
      const name='batch-'+i,file=join(portico,name+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(portico))await wait(20000)
      if(mode==='follow'&&!existsSync(file))break
      const z=measure(i)
      all.push(...z.rows)
      const total=summary(all)
      write(root,name,{...z,current:summary(z.rows),total},verify)
      console.log(JSON.stringify({i,total}))
    }
  }finally{done()}
}
