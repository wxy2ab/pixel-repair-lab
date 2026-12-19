// Recover duplicate executions without rewriting the original balanced
// 12-way experiment. Revisit every unsolved seat, irrespective of family.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native,game,check} from './mistvale-evolution-toll-eval-control.mjs'
import {home} from './mistvale-evolution-bay-complete.mjs'
import {book} from './mistvale-evolution-bay-train.mjs'
import {data} from './mistvale-evolution-bay-data.mjs'
import {setup as full} from './mistvale-evolution-bay-complete.mjs'
import {families} from './mistvale-evolution-harbor-family.mjs'
import {option} from './mistvale-evolution-harbor-retry.mjs'
import {window} from './mistvale-evolution-harbor-window.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['bay-train','bay-data','harbor-family','harbor-window','harbor-front',
  'harbor-river-games','harbor-retry','harbor-shield','harbor-budget'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='bay-more/'+revision
export const plans={
  approach:[{kind:'assault',start:1,fire:5,size:3,gate:7,axis:-1,far:true,span:3}],
  saving:[
    {kind:'save',start:3,fire:5,gate:7,size:4,axis:1,screen:true,span:3},
    {kind:'save',start:2,fire:6,gate:6,size:1,axis:-1,screen:false,span:3},
    {kind:'save',start:1,fire:4,gate:11,size:3,axis:0,screen:true,span:3}],
  shelter:[
    {kind:'defense',start:3,fire:5,grove:true,gear:true,span:4},
    {kind:'defense',start:2,fire:6,grove:false,gear:false,span:3},
    {kind:'defense',start:1,fire:4,grove:false,gear:true,span:5}],
  opportunity:[
    {until:5,early:false,prepare:{kind:'defense',start:3,fire:4,grove:false,gear:true,span:2}},
    {until:5,early:true,prepare:{kind:'save',start:2,fire:5,gate:8,size:3,axis:-1,screen:true,span:2}},
    {until:6,early:false,prepare:{kind:'defense',start:1,fire:4,grove:true,gear:false,span:2}}]}
function driver(q){
  return (M,ctx,spec,record)=>{
    if(q.kind)return option(M,ctx,spec.intent,q,record)
    const prepare=option(M,ctx,spec.intent,q.prepare,record)
    const dispatch=window(M,ctx,spec,record,q.early)
    return v=>v.round<q.until?prepare(v):dispatch(v)
  }
}
const filename=(dir,j)=>join(dir,'games',j.i+'-'+j.seat+'-'+j.family+'-'+j.round+'.json.gz')
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights
  await batch(url,tag,null,({key,dir,j,map,verify})=>{
    if(!weights){
      weights=get(dir,'weights')
      const plan=get(dir,'plan')
      assert.deepEqual([digest(weights),digest(plan),plans],[plan.weights,key,plan.plans])
    }
    const file=filename(dir,j),request=digest([key,j,map]),q=plans[j.family][j.round]
    const play=()=>game(M,weights,map,j.seat,driver(q))
    let fresh=false
    if(!existsSync(file)){
      assert.ok(!verify)
      const one=play(),receipt=check(M,map,one,j.seat)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
      fresh=true
    }
    const {one,receipt,link,request:ref}=packed(file)
    assert.equal(request,ref)
    assert.equal(link,digest([request,one,receipt]))
    const data=one.data
    assert.equal(data.terrain,map.terrain)
    assert.equal(data.combat,j.combat)
    if(!fresh)assert.deepEqual(check(M,map,one,j.seat),receipt)
    const result=terminal(data,j.seat)
    if(result.win&&j.unsolved)assert.equal(digest(play()),digest(one))
    return {j,link,result,repairs:data.repairs.filter(t=>t.seat===j.seat).length}
  })
}
export function missing(row,family){
  const list=family?[...families[family].map(a=>row.results[a]),...row.more.filter(e=>e.j.family===family).map(e=>e.result)]:[]
  return family?new Set(list.map(t=>t.hash)).size<3:!Object.values(row.results).some(r=>r.win)
}
export function jobs(rows,round){
  return rows.flatMap(t=>Object.keys(families).flatMap(family=>{
    const unsolved=missing(t)
    if(!plans[family][round]||!(round===0&&unsolved||missing(t,family)))return []
    return [{i:t.i,seat:t.seat,combat:t.combat,family,round,unsolved}]
  }))
}
export async function run(verify=false){
  const parent=book(63)
  const plan={revision,source:parent.key,domain:parent.plan.domain,weights:parent.plan.weights,plans,
    split:'search',protocol:'Supplement only. First add all four families to every unsolved seat. Rescue duplicate routes for all families.'}
  const key=digest(plan),dir=join(home,'more',key)
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const maps=new Map()
    const rows=parent.rows.map(t=>({...t,more:[]}))
    const inputs=new Set(rows.filter(t=>missing(t)||Object.keys(families).some(f=>missing(t,f))).map(t=>t.index))
    console.log(JSON.stringify({key,indices:inputs.size,initial:jobs(rows,0).length}))
    write(dir,'weights',full(63).weights,closed)
    for(const index of inputs){
      const db=data(index)
      assert.deepEqual([db.domain,db.weights],[plan.domain,plan.weights])
      for(const map of db.maps){
        maps.set(map.i,map)
        const anchor=db.load(map,null,'base').one
        for(const t of rows.filter(t=>t.i===map.i)){
          assert.deepEqual([map.terrain,terminal(anchor.data,t.seat)],[t.terrain,t.results.base])
          t.combat=anchor.data.combat
        }
      }
    }
    for(let round=0;round<3;round++){
      const q=jobs(rows,round)
      write(dir,'stage-'+round,q,closed)
      if(!q.length)break
      const list=q.map(j=>({key,dir,j,map:maps.get(j.i),verify:closed}))
      const replies=await batch(url,tag,list,null,Number(process.env.HARBOR_WORKERS||4))
      for(const [id,t] of replies.entries()){
        assert.deepEqual(t.j,q[id])
        rows.find(r=>r.i===t.j.i&&r.seat===t.j.seat).more.push(t)
      }
      console.log(JSON.stringify({round,n:q.length,hash:digest(replies)}))
    }
    const cv=[['batch','map','seat','family','variant','unresolved_before','win','timeout','rounds','losses','hash','link']]
    const pending=[],added=[],short=[]
    for(const t of rows){
      const id=t.i+'/'+t.seat
      for(const f of Object.keys(families))if(missing(t,f))short.push([id,f])
      if(missing(t))(t.more.some(g=>g.result.win)?added:pending).push(id)
      for(const {result:r,j,link} of t.more)
        cv.push([t.index,t.i,t.seat,j.family,j.round,+j.unsolved,+r.win,+r.timeout,r.rounds,r.losses,r.hash,link])
    }
    const games=rows.flatMap(r=>r.more)
    const summary={key,hash:digest(rows),csv:table(dir,'trials',cv,closed),n:games.length,
      repairs:games.reduce((s,t)=>s+t.repairs,0),added,pending,short}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
