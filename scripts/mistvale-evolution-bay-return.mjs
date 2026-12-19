// Cross-check follow-up decisions learned on the old limited-action
// archive against the still-unsolved unlimited-action truce seats.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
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
import {layoutFor,names} from './mistvale-evolution-bay-timing-policy.mjs'
import {layout} from './mistvale-evolution-bay-timing-refuge.mjs'
import {follow} from './mistvale-evolution-bay-timing-after-policy.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const parent='014a2fd8c9d9c8011296def48b5ec5f4acd5dbf2085c6be9a5e2c25f3cf6f159'
const url=new URL(import.meta.url)
const revision=version([url.href,...['bay-more','bay-data','bay-train','bay-timing-policy','bay-timing-refuge',
 'bay-timing-after-policy','harbor-revisit-policy','toll-eval-control'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='bay-return/'+revision
const path=(dir,j)=>join(dir,'games',[j.i,j.seat,j.q.policy,j.mode].join('-')+'.json.gz')
const id=t=>t.i+'/'+t.seat
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights
  await batch(url,tag,null,({key,dir,map,j,verify})=>{
    if(!weights){
      weights=get(dir,'weights')
      const plan=get(dir,'plan')
      assert.deepEqual([digest(weights),digest(plan)],[plan.weights,key])
    }
    const file=path(dir,j),request=digest([key,map,j])
    const play=()=>game(M,weights,map,j.seat,(M,ctx,spec,record)=>
      follow(M,ctx,spec.intent,j.q,j.mode,record,{push:x=>record({stage:'regroup',...x})}))
    if(!existsSync(file)){
      assert.ok(!verify)
      const one=play(),receipt=check(M,map,one,j.seat)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,receipt,link,request:ref}=packed(file)
    assert.equal(request,ref)
    assert.equal(link,digest([request,one,receipt]))
    const d=one.data
    assert.deepEqual([d.terrain,d.combat],[map.terrain,j.combat])
    if(verify)assert.deepEqual(check(M,map,one,j.seat),receipt)
    const result=terminal(d,j.seat)
    if(result.win)assert.equal(digest(play()),digest(one))
    const first=one.observations.find(t=>t.value.stage==='regroup')
    const split=first?{offset:first.offset,round:first.value.round,prefix:digest(d.trace.slice(0,first.offset))}:null
    if(j.split)assert.deepEqual(split,j.split)
    return {j,link,result,split,repairs:d.repairs.filter(t=>t.seat===j.seat).length}
  })
}
export async function run(verify=false){
  const src=join(home,'more',parent),from=get(src,'plan'),s=get(src,'summary'),all=get(src,'rows')
  assert.deepEqual([digest(from),s.key,s.hash,from.source],[parent,parent,digest(all),book(63).key])
  const rows=all.filter(t=>s.pending.includes(id(t)))
  assert.deepEqual(rows.map(id),s.pending)
  const plan={revision,parent,source:s.hash,weights:from.weights,split:'search',pending:s.pending,
    starts:[...names,'refuge'],after:['rally','switch','resupply'],protocol:'Always play the four initial strategies. Branch at observable regroup decisions only.'}
  const key=digest(plan),dir=join(home,'return',key)
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    write(dir,'weights',get(src,'weights'),closed)
    console.log(JSON.stringify({key,n:rows.length}))
    const maps=new Map()
    for(const index of new Set(rows.map(t=>t.index)))for(const m of data(index).maps)maps.set(m.i,m)
    const pool=async (turn,list)=>{
      write(dir,'stage-'+turn,list,closed)
      if(!list.length)return []
      const jobs=list.map(j=>({key,dir,j,map:maps.get(j.i),verify:closed}))
      const output=await batch(url,tag,jobs,null,Number(process.env.HARBOR_WORKERS||4))
      assert.deepEqual(output.map(t=>t.j),list)
      return output
    }
    const first=await pool(1,rows.flatMap(({i,seat,players,terrain,combat})=>{
      const m=maps.get(i)
      assert.equal(terrain,m.terrain)
      assert.ok(!m.config.townLimits?.actions)
      return plan.starts.map(mode=>({i,seat,combat,q:mode==='refuge'?layout(0,players):layoutFor(0,players,mode),mode:'rally'}))
    }))
    const after=await pool(2,first.filter(t=>t.split).flatMap(({j,split})=>
      ['switch','resupply'].map(mode=>({...j,mode,split}))))
    const games=first.concat(after),added=[],pending=[]
    const csv=[['batch','map','seat','players','opening','after','split_round','split_offset','win','rounds','losses','hash','link']]
    for(const t of rows){
      t.attempts=games.filter(r=>id(r.j)===id(t))
      assert.ok(t.attempts.length>=4)
      const winners=t.attempts.filter(r=>r.result.win)
      if(winners.length)added.push(id(t))
      else pending.push(id(t))
      for(const {j,split,result:r,link} of t.attempts)
        csv.push([t.index,t.i,t.seat,t.players,j.q.policy,j.mode,split?.round??'',split?.offset??'',+r.win,r.rounds,r.losses,r.hash,link])
    }
    const group=(xs,f)=>Object.fromEntries([...Map.groupBy(xs,f)].map(([k,v])=>[k,{n:v.length,wins:v.filter(t=>t.result.win).length}]))
    const summary={key,hash:digest(rows),csv:table(dir,'paths',csv,closed),n:games.length,
      repairs:games.reduce((s,t)=>s+t.repairs,0),timeouts:games.filter(t=>t.result.timeout).length,
      distinct:new Set(games.map(t=>id(t.j)+'/'+t.result.hash)).size,opening:group(first,t=>t.j.q.policy),
      triggered:group(games.filter(t=>t.split),t=>t.j.mode),added,pending}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
