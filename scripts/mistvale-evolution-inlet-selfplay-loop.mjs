// Search -> native outcomes -> signed preferences -> policy and search
// fit -> a different SEARCH terrain. One immutable commit per whole map.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as feed,read} from './mistvale-evolution-inlet-selfplay-attack-feed.mjs'
import {reserve} from './mistvale-evolution-inlet-selfplay-bank.mjs'
import {execute} from './mistvale-evolution-inlet-selfplay-play.mjs'
import {diagnosis,fit,summarize} from './mistvale-evolution-inlet-selfplay-learn.mjs'

const revision=version([...sources('mistvale-evolution-inlet-selfplay-loop.mjs')])
export const root=join(home,'selfplay-loop',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
const limit=36000,windowSize=4096
export function train(history,state){
  const model=fit(history,state?.dry??0)
  if(state?.bad>=2)model.margin=.15
  return model
}
export function append(history,labels){
  for(const {v,w,won,delta,better,unconditional} of labels)
    history.push({v,w,won,delta,better,unconditional})
  if(history.length>windowSize)history.splice(0,history.length-windowSize)
}
export function header(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  return {revision,opponent,split:'search',limit,windowSize,
    source:has(feed,'plan')?digest(get(feed,'plan')):null,
    protocol:'All physical seats. One V13.12 self-play baseline. One public candidate or blind probe, conditional offline search, wider exploration after three unproductive maps. No game promotion.'}
}
export function update(state,history,rows,labels){
  const current=summarize(rows)
  const diag=diagnosis(current,state)
  append(history,labels)
  const model=train(history,diag)
  return {current,diag,model}
}
export async function run(mode,n){
  assert.ok(['run','verify','replay','follow'].includes(mode))
  const verify=mode==='verify'||mode==='replay'
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<=limit)
  const unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const plan=header()
    save(root,'plan',plan,verify)
    console.log(root)
    let chain=digest(plan),page,prior=null,imported=0,warm=plan.source
    const M=native(),history=[],seen=new Set()
    undo=installKnownForts(M);mask=protectedView(M)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      if(stop())return
      const dir=join(root,'map-'+j),closed=has(root,'closed-'+j)
      if(verify)assert.ok(closed,'Unsealed map '+j)
      if(!verify&&!closed){
        const {bavail,bsize}=statfsSync(root)
        if(bavail*bsize<5*1024**3)throw Error('Insufficient free space for search archive')
      }
      if(j%36===0)page=await reserve(Math.floor(j/36),verify||closed)
      const m=page.maps[j%36]
      assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
      // A retry uses its previous sealed import boundary, even when more
      // historical teacher samples have arrived since the interruption.
      const pinned=has(dir,'ticket')?get(dir,'ticket'):null
      if(pinned)assert.ok(Number.isSafeInteger(pinned.imported)&&pinned.imported>=imported&&pinned.imported<=36)
      while(warm&&imported<(pinned?.imported??36)&&has(feed,'closed-'+imported)){
        const data=read(imported)
        for(const t of data.rows)assert.ok(!seen.has(t.terrain))
        append(history,data.labels.map(t=>({...t,unconditional:true})))
        warm=digest(data.receipt);imported++
      }
      const model=train(history,prior)
      const ticket={chain,j,m,bank:page.key,imported,warm,history:digest(history),model}
      save(dir,'ticket',ticket,verify||closed)
      let rows,labels,baseCost
      if(closed&&!verify){
        const old=get(root,'closed-'+j)
        rows=get(dir,'rows');labels=get(dir,'labels');baseCost=old.baseCost
      }else{
        if(!verify)console.log('starting',j,m.i,m.players,model.count,model.margin,model.wide)
        const out=execute(M,mask,dir,ticket,mode,stop)
        if(!out)return
        ;({rows,labels,baseCost}=out)
        save(dir,'rows',rows,verify);save(dir,'labels',labels,verify)
      }
      eq(rows.map(t=>[t.i,t.terrain,t.seat]),m.seats.map(k=>[m.i,m.terrain,k]))
      const next=update(prior,history,rows,labels)
      save(dir,'model',next.model,verify||closed)
      const seal={j,chain,ticket:digest(ticket),baseCost,rows:digest(rows),labels:digest(labels),
        learned:labels.length,model:digest(next.model),samples:next.model.count,imported,
        current:next.current,diag:next.diag}
      save(root,'closed-'+j,seal,verify||closed)
      chain=digest(seal);prior=next.diag
      if(!closed||verify)console.log('closed',j,JSON.stringify(seal.current),'samples',seal.samples,'next',prior.next)
    }
    if(n===limit)save(root,'summary',{chain,diag:prior},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?limit:1)))
}
