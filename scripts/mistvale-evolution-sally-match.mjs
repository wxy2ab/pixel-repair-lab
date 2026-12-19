// Full rotation of search batches 43–63 only. Each candidate gets an
// independent physical match with the archived truce(base) opposition.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {native,game,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {root,version,packed,compress,environment} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {where} from './mistvale-evolution-delta-games.mjs'
const file=process.argv[4]??'strike'
assert.match(file,/^[a-z-]+$/)
const moduleName='mistvale-evolution-sally-'+file+'.mjs'
const {command,modes}=await import('./'+moduleName)
const url=new URL(import.meta.url)
export const revision=version([url.href,...sources(moduleName),
  ...['known-forts','toll-eval-control','routing-boards','delta-games','bay-data'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='sally/'+revision,home=join(root,'training/mistvale/evolution/sally',revision)
const path=(dir,j)=>join(dir,'games',j.i+'-'+j.seat+'-'+j.arm+'.json.gz')
const arms=Object.keys(modes)
export function read(dir,key,j){
  const g=packed(path(dir,j))
  assert.equal(g.request,digest([key,j]))
  assert.equal(g.link,digest([g.request,g.one,g.receipt]))
  return g
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const cache=new Map()
  await batch(url,tag,null,({key,dir,j,verify})=>{
    if(!cache.has(key)){
      const weights=get(dir,'weights'),plan=get(dir,'plan')
      assert.deepEqual([digest(weights),digest(plan),revision],[plan.weights,key,plan.revision])
      cache.set(key,{weights,plan})
    }
    const {weights,plan}=cache.get(key),map=plan.maps.find(t=>t.i===j.i)
    const play=()=>game(M,weights,map,j.seat,(M,ctx,spec,record)=>command(M,ctx,spec,record,modes[j.arm]))
    const file=path(dir,j),request=digest([key,j]),fresh=!existsSync(file)
    if(fresh){
      assert.ok(!verify)
      const one=play(),receipt=check(M,map,one,j.seat)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,link,receipt}=read(dir,key,j)
    if(!fresh)assert.deepEqual(check(M,map,one,j.seat),receipt)
    const result=terminal(one.data,j.seat)
    if(verify)assert.equal(digest(play()),digest(one))
    assert.deepEqual([one.data.terrain,one.data.combat],[map.terrain,j.combat])
    const events=one.observations.map(t=>t.value)
    const shots=events.filter(t=>t.reason==='strike')
    const counts=Object.fromEntries([...Map.groupBy(events,e=>e.reason)].map(([k,a])=>[k,a.length]))
    return {j,link,result,report:{counts,first:shots[0]?.round??null,blind:events.filter(t=>!t.seen).length,
      repairs:one.data.repairs.length}}
  })
}
export function prepare(index,verify=false){
  assert.ok(Number.isInteger(index)&&index>=43&&index<=63)
  const ref=where(index),b=ref.b,weights=get(ref.dir,'weights'),bank=trainingBoards(index,{worker:true})
  assert.equal(digest(weights),b.weights)
  const maps=[],rows=[]
  for(const [i,group] of Map.groupBy(b.rows,r=>r.i)){
    const {row}=bank.load(bank.tasks.find(t=>t.i===i&&!t.seat))
    assert.equal(row.split,'search')
    const {config,terrain}=row
    assert.equal(config.victory,'leaders')
    assert.ok(!config.townLimits?.actions)
    maps.push({i,config,terrain})
    const control=get(ref.dir,'rows').find(t=>t.i===i)
    const anchor=packed(join(ref.dir,'games',i+'-0-spear.json.gz'))
    assert.equal(anchor.link,digest([anchor.request,anchor.one,anchor.receipt]))
    assert.equal(anchor.link,control.links.spear)
    const combat=anchor.one.data.combat
    for(const t of group){
      assert.equal(terrain,t.terrain)
      assert.equal(control.links.base,t.links.base)
      rows.push({i,index,seat:t.seat,players:t.players,fog:config.fog,terrain,combat,links:{base:t.links.base},
        results:{base:t.results.base},reports:{}})
    }
  }
  assert.equal(rows.length,18)
  const plan={file,revision,engine:environment(),index,split:'search',domain:b.domain,weights:b.weights,source:b.hash,
    reference:ref.key,modes,maps,input:bank.hash}
  const key=digest(plan),dir=join(home,'batch-'+index)
  const jobs=rows.flatMap(({i,seat,combat})=>arms.map(arm=>({dir,key,verify,j:{i,seat,arm,combat}})))
  write(dir,'plan',plan,verify);write(dir,'weights',weights,verify)
  return {plan,key,dir,rows,jobs}
}
export async function run(first,last,verify=false){
  assert.ok(first>=43&&last<=63&&first<=last)
  for(let i=first;i<=last;){
    const pack=[]
    for(let n=0;n<3&&i<=last;i++,n++)pack.push(prepare(i,verify))
    const jobs=pack.flatMap(t=>t.jobs),start=Date.now()
    console.log(JSON.stringify({revision,n:jobs.length,index:pack[0].plan.index}))
    const replies=await batch(url,tag,jobs,null,3)
    for(const {key,dir,rows,plan} of pack){
      for(const t of rows)for(const arm of arms){
        const {j,link,result,report}=replies.shift()
        assert.deepEqual(j,{i:t.i,seat:t.seat,arm,combat:t.combat})
        t.links[arm]=link;t.results[arm]=result;t.reports[arm]=report
      }
      const wins=Object.fromEntries(['base',...arms].map(k=>[k,rows.filter(r=>r.results[k].win).length]))
      const summary={index:plan.index,key,hash:digest(rows),wins,
        repairs:rows.flatMap(t=>Object.values(t.reports)).reduce((s,t)=>s+t.repairs,0)}
      write(dir,'rows',rows,verify);write(dir,'summary',summary,verify)
      console.log(JSON.stringify(summary))
    }
    console.log('seconds',(Date.now()-start)/1000)
  }
}
if(import.meta.main&&isMainThread)await run(Number(process.argv[2]??43),Number(process.argv[3]??45),process.argv.includes('--verify'))
