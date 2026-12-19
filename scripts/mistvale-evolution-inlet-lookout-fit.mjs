// Fit a public estimate for baseline continuation. Freeze the candidate
// before scoring later maps. A small early copy can exercise integration;
// it is not selected by comparing it with the larger fits.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as data,read} from './mistvale-evolution-inlet-lookout-data.mjs'
import {boost} from './mistvale-evolution-inlet-harbor-pair-continue.mjs'
import {predict} from './mistvale-evolution-inlet-lookout-value.mjs'
const revision=version([...sources('mistvale-evolution-inlet-lookout-fit.mjs')])
export const root=join(home,'lookout-fit',revision)
const eq=assert.deepEqual
export const context=['players','round','leaders','slots','city','density','size','hidden','fog']
export const simple=context.concat(['cash','income','capital','strength','strongest','edge','share','opposition',
  'own_units','foe_units','own_hp','foe_hp','own_lordHp','foe_lordHp','knownSides'])
export function fit(rows,keys,through){
  const examples=rows.flatMap(t=>t.points.map(({x})=>({x:keys.map(k=>x[k]),w:3/t.players,y:[Number(t.y.win)]})))
  assert.ok(examples.length)
  const forest=boost(examples,{rounds:80,step:.10,prior:14,depth:4,seed:237})
  return {keys,forest,through,samples:examples.length,seats:rows.length}
}
export function score(rows,models){
  return rows.flatMap(t=>t.points.map(({x,offset})=>{
    const p=Object.fromEntries(Object.entries(models).map(([k,m])=>[k,predict(m,x)]))
    return {i:t.i,seat:t.seat,terrain:t.terrain,n:t.players,round:x.round,offset,p,win:t.y.win}
  }))
}
export function measure(rows){
  if(!rows.length)return null
  const result={}
  for(const k of Object.keys(rows[0].p)){
    let brier=0,log=0,bias=0
    for(const {p,win} of rows){
      const error=p[k]-Number(win)
      brier+=error*error
      bias+=error
      log-=Math.log(win?p[k]:1-p[k])
    }
    result[k]={brier:brier/rows.length,log:log/rows.length,bias:bias/rows.length}
  }
  return {n:rows.length,maps:new Set(rows.map(t=>t.terrain)).size,result}
}
// Conditional on an opportunity to act. Bootstrap complete terrains,
// retaining all seats and observations in a cluster.
export function interval(rows,a,b){
  const clusters=Array.from(Map.groupBy(rows,t=>t.terrain).values(),rs=>[rs.length,rs.reduce((sum,t)=>
    sum+(t.p[a]-Number(t.win))**2-(t.p[b]-Number(t.win))**2,0)])
  let seed=67329
  const rep=Array.from({length:3000},()=>{
    let delta=0,n=0
    for(let j=0;j<clusters.length;j++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const [size,sum]=clusters[Math.floor(seed/4294967296*clusters.length)]
      n+=size;delta+=sum
    }
    return delta/n
  }).sort((x,y)=>x-y)
  return [rep[75],rep[2924]]
}
export function report(rows){
  const by=f=>Object.fromEntries(Array.from(Map.groupBy(rows,f),([k,rs])=>[k,measure(rs)]))
  const full=measure(rows)
  return {full,byRound:by(t=>t.round),byPlayers:by(t=>t.n),
    versusSimple:interval(rows,'board','simple'),versusRule:interval(rows,'board','rule')}
}
export async function run(mode){
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  try{
    assert.ok(verify||mode==='follow'||mode==='run')
    const src=get(data,'plan'),keys=get(data,'features')
    eq([src.split,src.through,src.tune,src.last,keys.length],['search',200,204,210,301])
    const plan={revision,source:digest(src),schema:digest(keys),split:'search',pilot:186,
      through:200,calibration:204,holdout:210,protocol:'position weighted, whole terrain split, unmodified V13.12 labels'}
    const key=digest(plan)
    console.log(root)
    save(root,'plan',plan,verify)
    const seen=new Set(),groups=[],all=[],reports=[]
    let models
    for(let b=184;b<=210;b++){
      while(!existsSync(join(data,'page-'+b+'.json'))){
        if(mode==='run'||existsSync(join(root,'STOP')))return
        assert.ok(!verify&&alive(data),'Missing Lookout baseline data')
        await wait(8000)
      }
      if(!verify&&existsSync(join(root,'STOP')))return
      const page=read(b)
      const meta=get(data,'page-'+b)
      eq([meta.grid,meta.schema],[src.stamps[b-184].grid,plan.schema])
      for(const [terrain,rs] of Map.groupBy(page,t=>t.terrain)){
        assert.ok(!seen.has(terrain));seen.add(terrain)
        eq(rs.map(t=>t.seat),Array.from({length:rs[0].players},(_,k)=>k))
      }
      groups.push(meta.hash)
      const prior=all.length
      all.push(...page)
      if(b===186||b===191||b===200){
        const label=b===186?'pilot':b===191?'interim':'board'
        const board=fit(all,keys,b),simpleModel=fit(all,simple,b),rule=fit(all,context,b)
        models={board,simple:simpleModel,rule}
        save(root,label,board,verify)
        save(root,label+'-controls',{rule,simple:simpleModel},verify)
        save(root,label+'-seal',{key,through:b,source:digest(groups),models:digest(models)},verify)
        console.log(label,b,board.samples,board.forest.trees.length)
      }else if(models){
        const rows=score(all.slice(prior),models),phase=b<=191?'pilot':b<=200?'interim':b<=204?'calibration':'holdout'
        const item={key,b,phase,through:models.board.through,source:meta.hash,models:digest(models),rows:digest(rows),metrics:measure(rows)}
        save(root,'rows-'+b,rows,verify);save(root,'eval-'+b,item,verify)
        reports.push(item)
        console.log(b,phase,JSON.stringify(item.metrics))
      }
      if(b===204){
        const rec=reports.filter(t=>t.phase==='calibration').flatMap(t=>get(root,'rows-'+t.b))
        const chosen=measure(rec).result
        const label=chosen.board.brier<=chosen.simple.brier?'board':'simple'
        save(root,'model',models[label],verify)
        save(root,'release',{key,label,model:digest(models[label]),calibration:report(rec)},verify)
      }
    }
    const holdout=reports.filter(t=>t.phase==='holdout').flatMap(t=>get(root,'rows-'+t.b))
    eq([seen.size,all.length],[972,2916])
    save(root,'summary',{key,model:digest(get(root,'model')),reports:digest(reports),holdout:report(holdout)},verify)
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
