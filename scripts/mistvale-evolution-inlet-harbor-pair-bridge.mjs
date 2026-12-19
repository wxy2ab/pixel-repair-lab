// Separate two questions on the predeclared limited-leaders subset.
// Which matrix helps a first intervention? Does it transfer to a new opening?
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {setup as parent} from './mistvale-evolution-inlet-harbor-pair-fresh.mjs'
import {trigger} from './mistvale-evolution-inlet-ford-match.mjs'
import {observer,controller} from './mistvale-evolution-inlet-contact-policy.mjs'
import {matrix} from './mistvale-evolution-inlet-harbor-matrix.mjs'
import {first as opening} from './mistvale-evolution-inlet-harbor-field.mjs'
import {root as archive,first as view} from './mistvale-evolution-inlet-harbor-pair-contact.mjs'
import {dataset,fit,root as training} from './mistvale-evolution-inlet-harbor-pair-encounter.mjs'
import {forecast,choose} from './mistvale-evolution-inlet-harbor-pair-encounter-value.mjs'

const revision=version([...sources('mistvale-evolution-inlet-harbor-pair-bridge.mjs')])
export const root=join(home,'harbor-pair-bridge',revision)
const eq=assert.deepEqual
const file=(d,k)=>existsSync(join(d,k+'.json'))
const threshold=.035
export function setup(){
  const base=parent(),net=base.dir
  eq(digest(get(net,'plan')),base.key)
  const ids=base.config.maps.flatMap((m,j)=>m.config.victory==='leaders'&&m.config.townLimits?.actions?[j]:[])
  const maps=ids.map(j=>base.config.maps[j])
  eq([maps.length,maps.flatMap(m=>m.seats).length],[120,360])
  validate(maps,'dev')
  const pages=dataset(),rows=pages.flat(),keys=get(archive,'features'),p=get(training,'plan')
  eq([p.split,p.source,p.schema,rows.length],['search',digest(pages),digest(keys),891])
  const used=new Set(rows.map(t=>t.terrain))
  assert.ok(maps.every(t=>!used.has(t.terrain)))
  const models={}
  for(const k of ['core','opening','contact']){
    const m=models[k]=fit(rows,k,k==='core'?[]:keys)
    eq(m.base.trees.length,60)
    for(const t of Object.values(m.arms).flat())eq(t.trees.length,38)
  }
  const plan={revision,source:base.key,split:'dev',ids,trained:p.source,models:digest(models),threshold,
    names:['base','core','opening','contact','rolling','joint'],
    primary:'Contact vs opening. Intervention uses the same public core and threshold, only the time for reading the 249 fields changes.',
    other:'Contact vs V13.12 and core. Joint vs rolling measures transfer of the contact head. No exclusions, no training on DEV.'}
  return {key:digest(plan),net,base,plan,models}
}
export function decide(models,name,x,initial,now){
  if(!x)return 'base'
  const k=name==='joint'?'contact':name
  const state=k==='opening'?initial:k==='contact'?now:null
  return choose(forecast(models[k],x,state),threshold)
}
function driver(models,name,make){
  return (M,ctx,base,record)=>{
    const see=observer(M),prior=make(M,ctx,base,record)
    let active,initial
    return v=>{
      if(!active){
        if(!initial&&name==='opening')initial=matrix(M,v)
        const hit=see(v)
        if(!hit)return prior(v)
        const now=matrix(M,v),arm=decide(models,name,hit.x,initial,now)
        record({stage:'bridge',arm,x:hit.x,now})
        active=arm==='base'?prior:controller(arm)(M,ctx,prior,record)
      }
      return active(v)
    }
  }
}
function info(M,mask,m,ref,seats){
  const at=trigger(M,mask,m,ref,seats)
  const fields=view(M,mask,m,ref.one.data,m.seats.map(s=>at.get(s)?.offset??null))
  return new Map(Array.from(at,([s,{x,offset,prefix}])=>{
    const field=fields.get(s)
    eq([field.offset,field.prefix],[offset,prefix])
    return [s,{x,now:field.x,offset,prefix}]
  }))
}
function execute(M,mask,config,j,verify){
  const {base:p,models,plan,key}=config,m=p.config.maps[j],g=domain(m.config)
  const ref=verified(p.dir,p.key,m,null,'base'),initial=opening(M,mask,m,ref.one.data)
  const observed=info(M,mask,m,ref,m.seats)
  const choices=get(p.dir,'choice-'+j)
  eq([choices.key,choices.j,choices.selection.map(t=>t.seat)],[p.key,j,m.seats])
  const choicesBySeat=choices.selection.map(({seat,routes:{rolling:o}})=>{
    const a=observed.get(seat),start=o==='base'?ref:verified(p.dir,p.key,m,seat,o)
    const b=o==='base'?a:info(M,mask,m,start,[seat]).get(seat)
    const options=plan.names.map(k=>{
      const joint=k==='rolling'||k==='joint',before=joint?o:'base',v=joint?b:a
      const arm=k==='rolling'||k==='base'?'base':decide(models,k,v?.x,initial.get(seat)?.x,v?.now)
      return {k,before,arm,v}
    })
    return {seat,o,start,options}
  })
  const selection=choicesBySeat.map(({seat,options})=>({seat,options:options.map(({k,before,arm,v})=>
    [k,before,arm,v?.offset??null,digest(v??null)])}))
  save(root,'choice-'+j,{key,j,selection},verify)
  const rows=[]
  for(const {seat,o,start,options} of choicesBySeat){
    const used=new Map([['base/base',ref],[o+'/base',start]])
    const routes={},results={},links={}
    for(const {k,before,arm,v} of options){
      const code=routes[k]=before+'/'+arm
      if(!used.has(code)){
        const w=p.config.weights,make=actor(g,before,{player:w.player,model:w.selector})
        const item=runOne(M,mask,m,seat,k,root,key,driver(models,k,make),verify,false)
        const mark=item.one.observations.find(t=>t.value.stage==='bridge')
        eq([mark?.offset,mark?.value.arm,mark?.value.x,mark?.value.now],[v.offset,arm,v.x,v.now])
        eq(digest(item.one.data.trace.slice(0,v.offset)),v.prefix)
        used.set(code,item)
      }
      const {one,receipt,link}=used.get(code)
      eq([one.data.combat,receipt.hash,receipt.repairs],[ref.one.data.combat,one.data.hash,0])
      for(const {offset,round,action} of one.orders[seat])eq(one.data.trace[offset],[seat,round,action])
      links[k]=link
      results[k]=terminal(one.data,seat)
    }
    rows.push({index:m.index,i:m.i,players:m.players,seat,combat:ref.one.data.combat,routes,results,links})
  }
  save(root,'done-'+j,{j,key,hash:digest(rows)},verify)
  return rows
}
export async function run(mode){
  const config=setup(),{key,plan,net}=config
  const verify=mode==='verify',status=mode==='status'
  assert.ok(verify||status||mode==='follow')
  const count=plan.ids.filter(j=>file(root,'done-'+j)).length
  console.log(JSON.stringify({root,key,completed:count,limit:plan.ids.length}))
  if(status){
    save(root,'plan',plan,true)
    if(file(root,'summary'))console.log(JSON.stringify(get(root,'summary').all))
    return
  }
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    save(root,'models',config.models,verify)
    save(root,'plan',plan,verify)
    const M=native(),rows=[]
    undo=installKnownForts(M);mask=protectedView(M)
    for(const j of plan.ids){
      if(!verify&&existsSync(join(root,'STOP')))return
      while(!file(net,'done-'+j)){
        assert.ok(!verify&&alive(net),'Resume harbor-pair-fresh')
        await wait(30000)
        if(existsSync(join(root,'STOP')))return
      }
      rows.push(...execute(M,mask,config,j,verify||file(root,'done-'+j)))
      if(rows.length%18===0)console.log(JSON.stringify({seats:rows.length,limit:360}))
    }
    eq(rows.length,360)
    while(!file(net,'summary')){
      if(!verify&&existsSync(join(root,'STOP')))return
      assert.ok(!verify&&alive(net),'Resume harbor-pair-fresh')
      await wait(30000)
    }
    const source=get(net,'rows')
    eq(digest(source),get(net,'summary').hash)
    for(const r of rows){
      const t=source.find(u=>u.i===r.i&&u.seat===r.seat)
      for(const k of ['base','rolling'])eq([t.links[k],t.results[k]],[r.links[k],r.results[k]])
    }
    const summary={key,rows:digest(rows),...report(rows,plan.names)}
    save(root,'rows',rows,verify);save(root,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
