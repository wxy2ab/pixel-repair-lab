// Paired ablation AFTER the new trial closed. Until a return order both
// candidates are identical. Rerun the non-returning arm whenever it can differ.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {driver} from './mistvale-evolution-toll-driver.mjs'
import {hiring} from './mistvale-evolution-toll-recruit.mjs'
import {get} from './mistvale-evolution-toll-eval-maps.mjs'
import {setup,sealed,game,native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {diff} from './mistvale-evolution-toll-compare.mjs'
const source='fc84402a97540b3e74eb829f773f2dffb0cc95627d4fd321f121f72f298123a5'
const url=new URL(import.meta.url)
const revision=version([url.href,...['toll-second','toll-recruit','toll-compare','toll-back','toll-position','toll-driver',
  'toll-eval-control','toll-eval-scan','campaign-stats','fork-play','known-forts'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='toll-ablate/'+revision
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  await batch(url,tag,null,({row,map,dir,key,parent,weights,verify})=>{
    const {i,seat}=row,name=i+'-'+seat+'.json.gz',file=join(dir,name)
    const b=packed(join(parent,'games',name))
    assert.equal(row.link,b.link)
    assert.equal(b.link,digest([b.request,b.game,b.receipt]))
    const e=b.game.orders[seat].find(t=>t.stage==='command/toll-return')
    assert.ok(e)
    const request=digest([key,map,row,weights])
    const replay=()=>game(M,weights,map,seat,driver)
    if(!existsSync(file)){
      assert.ok(!verify)
      const trial=replay(),receipt=check(M,map,trial,seat)
      compress(file,{request,game:trial,receipt,link:digest([request,trial,receipt])})
    }
    const v=packed(file),t=v.game
    assert.equal(v.request,request)
    assert.equal(v.link,digest([request,t,v.receipt]))
    assert.deepEqual(check(M,map,t,seat),v.receipt)
    assert.deepEqual(t.data.trace.slice(0,e.offset),b.game.data.trace.slice(0,e.offset))
    const toll=terminal(t.data,seat)
    const buys=hiring(t.data.trace,seat,e.round)
    if(verify&&(toll.winner!==row.results.back.winner||toll.timeout!==row.results.back.timeout||
      toll.win!==row.results.base.win||t.data.repairs.length))assert.equal(digest(replay()),digest(t))
    return {...row,control:{link:v.link,repairs:t.data.repairs.length,buys,round:e.round,
      first:diff(t.data.trace,b.game.data.trace,seat)},results:{...row.results,toll}}
  })
}
export async function run(verify=false,threads=5){
  const db=setup(1),folder=join(db.dir,'../return',source),summary=get(folder,'summary'),original=get(folder,'rows')
  assert.equal(digest(get(folder,'plan')),source)
  assert.equal(summary.hash,digest(original))
  assert.deepEqual(sealed(db).seal,summary.control)
  const plan={revision,source,hash:summary.hash,weights:digest(db.weights)}
  const key=digest(plan),dir=join(folder,'ablation',key),release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const jobs=original.filter(t=>t.returns).map(row=>({row,map:db.maps.find(m=>m.i===row.i),dir,key,parent:folder,weights:db.weights,verify}))
    const changed=await batch(url,tag,jobs,null,threads)
    const rows=original.map(t=>t.returns?changed.find(q=>q.i===t.i&&q.seat===t.seat):
      {...t,results:{...t.results,toll:t.results.back}})
    const play=report(rows,['base','toll','back'])
    const labels=rows.filter(t=>new Set(Object.values(t.results).map(t=>t.win)).size>1)
      .map(t=>[t.i+'/'+t.seat,t.players,...['base','toll','back'].map(k=>+t.results[k].win),t.control?.round??null])
    const out={key,hash:digest(rows),labels,n:changed.length,play,repairs:changed.filter(t=>t.control.repairs).length,
      hired:changed.reduce((n,t)=>n+t.control.buys,0),after:changed.reduce((n,t)=>n+t.buys,0)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',out,verify)
    console.log(JSON.stringify({...out,play:play.all}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'),Number(process.env.TOLL_WORKERS||5))
