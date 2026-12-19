// A second stockpile may outgrow the earlier four-refill cap. Once that
// column hands off, use the remaining supply on the same live side.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {processTasks} from './mistvale-evolution-outrider-games.mjs'
import {setup as previousCampaign,regroup} from './mistvale-evolution-outrider-regroup.mjs'
import {column} from './mistvale-evolution-outrider-column.mjs'

const revision=version([import.meta.url,...['games','column','wing','regroup'].map(k=>'mistvale-evolution-outrider-'+k+'.mjs')])
const search=[{stock:5,axis:0},{stock:6,axis:-2},{stock:5,axis:3},{stock:6,axis:2},
  {stock:4,axis:3},{stock:5,axis:-4},{stock:7,axis:0},{stock:6,axis:0}]
export function setup(){
  const prev=previousCampaign(),{rows,summary}=read(join(prev.dir,'step-4.json'))
  assert.equal(summary.key,prev.key)
  assert.equal(summary.hash,digest(rows))
  const parents=prev.plan.parents.filter(t=>!rows.some(r=>r.id===t.id&&r.actual.result.win))
  const plan={revision,previous:prev.plan.previous,source:summary.hash,parents,search}
  const key=digest(plan)
  return {key,plan,jobs:prev.jobs,dir:join(root,'training/mistvale/evolution/outrider',key)}
}
export function pursuit(M,ctx,spec,log){
  let n=0,active=false
  // Hold only the ordinary map orders, never an already recorded tactical action.
  const driver=regroup(M,{...ctx,notify:e=>{
    if(active&&e.action.item==='tailwind'&&e.action.kind==='use')n++
    ctx.notify(e)
  },fallback:v=>{
    if(!active)return ctx.fallback(v)
    if(!n&&v.round<spec.next.launch&&(v.bag.tailwind??0)<spec.next.stock){
      const regular=ctx.fallback(v)
      return {next(live=v){
        const a=regular.next(live)
        if(a.kind!=='move'&&a.item!=='tailwind')return a
        const action={kind:'end'}
        ctx.notify({stage:'rally',round:v.round,action})
        return action
      }}
    }
    if(n<4||!v.bag.tailwind)return ctx.fallback(v)
    const s=M.v4Visible(v),chief=s.units.find(t=>!t.side&&t.type==='leader')
    if(!M.usable(s,chief,'tailwind'))return ctx.fallback(v)
    const action=M.v11Orders.item(chief,'tailwind')
    let pressed=false,driver
    return {next(live=v){
      if(!pressed){
        pressed=true
        ctx.notify({stage:'extra',round:v.round,action})
        return action
      }
      driver??=column(M,ctx,{...spec.next,launch:live.round},log)(live)
      return driver.next(live)
    }}
  }},spec,log)
  return v=>{active=v.round>=spec.next.start;n=0;return driver(v)}
}
export function run({until=4,...options}={}){
  assert.ok(Number.isInteger(until)&&until>=1&&until<=search.length)
  const db=setup()
  const tasks=search.slice(0,until).flatMap(({stock,axis},index)=>db.plan.parents.map(t=>({
    id:t.id,arm:'pursuit-'+index,parent:t.link,policy:{open:t.policy,wait:false,next:{...t.policy,
      stock,axis,start:t.turn+1,launch:t.turn+stock+3,stop:t.turn+16}}})))
  const set=processTasks(db,tasks,'step-'+until,options,pursuit)
  for(const t of set.all){
    const {data}=packed(t.file),p=db.plan.parents.find(r=>r.id===t.task.id)
    assert.equal(digest(data.trace.slice(0,p.n)),p.prefix)
  }
  return set
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  run({...v,until:Number(v.until??4)})
}
