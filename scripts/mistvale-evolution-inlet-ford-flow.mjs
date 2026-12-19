// Longitudinal training on the 360 limited leaders SEARCH maps of
// Variety. Each complete 12-map panel updates the next model. No DEV.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {root as forecast} from './mistvale-evolution-inlet-shoal-forecast.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {models,common} from './mistvale-evolution-inlet-shoal-study.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {first} from './mistvale-evolution-inlet-shoal-board.mjs'
import {predict,decide} from './mistvale-evolution-inlet-shoal-value.mjs'
import {parameters,panel} from './mistvale-evolution-inlet-ford-fit.mjs'
import {train,summary} from './mistvale-evolution-inlet-ford-adaptive.mjs'
import {collect,verify} from './mistvale-evolution-inlet-ford-collect.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ford-flow.mjs')])
export const root=join(home,'ford-flow',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
const eligible=m=>m.config.victory==='leaders'&&!!m.config.townLimits?.actions
export function status(){
  let n=0,trained=0,latest=null
  for(let b=1;b<=30;b++){
    const d=join(root,'block-'+b)
    if(!has(d,'ticket'))break
    trained=b
    for(let j=1;j<=36&&has(d,'seat-'+j);j++)n++
    if(has(root,'closed-'+b))latest=get(root,'closed-'+b)
  }
  return {root,running:alive(root),trained,n,latest}
}
export async function run(last,mode){
  const audit=mode==='audit',again=mode==='verify',readonly=audit||again
  assert.ok(Number.isInteger(last)&&last>0&&last<=30&&(readonly||mode==='follow'||mode==='run'))
  const unlock=readonly?()=>{}:lock(root)
  let undo,mask
  try{
    console.log(root)
    const src=inputs(),raw=join(home,'variety',src.provenance.variety)
    const maps=src.queue.filter(eligible)
    const early=panel(1,33),seen=new Set(early.map(t=>t.terrain)),frozen=parameters(),net=models().map.model
    eq(get(series,'plan').provenance,src.provenance)
    eq([maps.length,maps.flatMap(t=>t.seats).length],[360,1080])
    assert.ok(maps.every(t=>!seen.has(t.terrain)))
    const plan={revision,source:digest(get(forecast,'plan')),provenance:src.provenance,split:'search',
      initial:digest(early),frozen:digest(frozen),opening:digest(net),ids:maps.map(t=>t.i),
      protocol:'Physical prefixes shared. Strict improvements only. Training completions after cutoff never count toward hits. All seats, before updating.'}
    save(root,'plan',plan,readonly)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const past=[]
    let chain=digest(plan),upstream=src.provenance.upstream
    const stop=()=>!readonly&&existsSync(join(root,'STOP'))
    for(let b=1;b<=last;b++){
      if(stop())return
      const d=join(root,'block-'+b),known=has(d,'ticket')
      const model=known&&!readonly?get(d,'model'):train(early,past,frozen)
      const ticket={b,chain,model:digest(model),prior:past.length,gate:model.gate}
      save(d,'model',model,known||readonly)
      save(d,'ticket',ticket,known||readonly)
      console.log(JSON.stringify({locked:b,player:model.gate.player,engine:model.gate.search,stalled:model.gate.stalled,extra:model.extra}))
      while(!has(forecast,'closed-'+b)){
        if(stop()||mode==='run')return
        assert.ok(!readonly&&alive(forecast),'Check forecast upstream')
        await wait(30000)
      }
      const seal=get(forecast,'closed-'+b),views=get(forecast,'rows-'+b),page=get(series,'closed-'+b)
      eq([seal.source,seal.rows,page.b],[digest(page),digest(views),b])
      const rows=[],receipts=[]
      for(let k=(b-1)*36;k<b*36;k++){
        const m=src.queue[k],source=src.read(k,upstream)
        upstream=source.upstream
        if(!eligible(m))continue
        const folder=join(raw,String(m.i)),key=digest(get(folder,'plan'))
        const reference=verified(folder,key,m,null,'base')
        const initial=first(M,mask,m,reference.one.data)
        for(const seat of m.seats){
          if(stop())return
          const v=views.find(t=>t.i===m.i&&t.seat===seat),a=source.rows[seat]
          const c=scene(m.config,seat),opening=decide(predict(net,c,initial.get(seat)?.x),common)
          eq([v.routes.map,v.results,v.c],[opening,a.results,c])
          const ref=opening==='base'?reference:verified(folder,key,m,seat,opening)
          eq([ref.link,ref.one.data.hash,ref.receipt.repairs],[a.links[opening],v.results[opening].hash,0])
          const j=rows.length+1,file=join(d,'trial-'+j+'.json.gz'),name='seat-'+j,done=has(d,name)
          const num=(b-1)*36+j-1
          if(readonly||done)assert.ok(existsSync(file))
          const build=()=>collect(M,mask,m,seat,opening,ref.one.data,model,num)
          if(!existsSync(file))compress(file,build())
          const trial=packed(file)
          if(again)eq(digest(trial),digest(build()))
          const row=verify(M,m,seat,opening,ref.one.data,v.results.base,model,num,trial,readonly||!done)
          const receipt={ticket:digest(ticket),ref:ref.link,num,trial:digest(trial),row:digest(row)}
          save(d,name,receipt,done||readonly)
          receipts.push(digest(receipt));rows.push(row)
          if(!done)console.log(JSON.stringify({b,j,i:m.i,seat,opening,round:row.x?.round,paid:row.call.spent,extra:row.extra,hit:row.call.hit}))
        }
      }
      eq([rows.length,upstream],[36,page.upstream])
      past.push(rows)
      save(d,'rows',rows,readonly)
      const result={b,chain,ticket:digest(ticket),source:digest(seal),receipts,rows:digest(rows),
        stats:summary(rows),totals:summary(past.flat())}
      save(root,'closed-'+b,result,readonly)
      chain=digest(result)
      console.log(JSON.stringify({b,chain,totals:result.totals}))
    }
    if(last===30)save(root,'summary',{chain,plan:digest(plan),totals:summary(past.flat())},readonly)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  if(process.argv[2]==='--status')console.log(JSON.stringify(status()))
  else await run(Number(process.argv[2]),process.argv[3]?.replace(/^--/,'')??'run')
}
