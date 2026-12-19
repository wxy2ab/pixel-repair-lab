// Replay frozen decisions again in the native game. The "first" target
// and outcome labels are read after the game, and never returned to a player.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {version,packed,environment} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {encounter,describe} from './mistvale-evolution-harbor-contact.mjs'
import {book} from './mistvale-evolution-harbor-limited-distribution.mjs'
import {first,detail,names} from './mistvale-evolution-harbor-limited-games.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...['harbor-limited-games','harbor-limited-distribution',
  'harbor-contact','known-forts','fork-play','council-games','pivot-source'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='harbor-limited-contact/'+revision
const policies=['base',...names]
export function state(data,seat,q,c){
  const pivot=data.trace.findIndex(([s,r])=>seat===s&&r===q.launch)
  const opening=data.trace.findIndex(([s,r,a])=>seat===s&&r===q.launch&&a.kind==='use'&&a.item==='tailwind')
  const prior=c.in&&(pivot<0||c.in.offset<pivot)
  const end=prior&&c.in.killed
  const shot=c.out?.round===q.launch
  return {...c,reached:pivot>=0,wound:!!prior,fatalBefore:!!end,
    launched:opening>=0,shot:!!shot,converted:!!shot&&c.out.killed}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input()
  installKnownForts(M)
  await batch(url,tag,null,({key,dir,row,job})=>{
    const {t,options,town}=job,{index,players,i,seat}=row
    const src=fetch(t),old=baseline(t,src).data
    assert.equal(town,src.proof.row.config.townLimits.actions)
    assert.deepEqual([row.terrain,seat,index,i,players],[t.terrain,t.seat,t.index,t.i,t.players])
    const contact={},traces={}
    for(const arm of policies){
      let data=old
      const q=options[arm]??options.direct
      if(arm!=='base'){
        const {request,link,game}=packed(join(dir,arm,i+'-'+seat+'.json.gz'))
        const receipt=row.trials[arm]
        assert.equal(request,digest([key,t,src.proof,src.env.config.policy,arm,q]))
        assert.equal(request,receipt.request)
        assert.equal(link,receipt.link)
        assert.equal(link,digest([request,game]))
        data=game.data
        assert.deepEqual([data.terrain,data.combat],[old.terrain,old.combat])
        assert.deepEqual(first(old.trace,data.trace,seat,q.start),receipt.first)
        assert.deepEqual(detail(data,seat,q,game.log),receipt.effect)
        assert.deepEqual(q,receipt.choice.q)
        const events=data.events.filter(t=>t.stage==='harbor-hard')
        assert.deepEqual(events.map(({offset,...e})=>e),game.log)
        assert.equal(events.length,receipt.edits)
        for(const e of events)assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
        assert.equal(game.repairs.length,receipt.repairs)
        traces[arm]=data.trace
      }else assert.deepEqual(detail(old,seat,q),row.anchor)
      const score=terminal(data,seat)
      assert.deepEqual(score,row.results[arm])
      const c=encounter(M,src,data)
      contact[arm]={win:score.win,hash:score.hash,...state(data,seat,q,c)}
    }
    for(const [a,b] of [['direct','inward'],['direct','outward'],['inward','outward']])
      assert.deepEqual(row.differences[a+'-'+b],first(traces[a],traces[b],seat,options[a].start))
    return {index,i,seat,players,town,launch:options.direct.launch,contact}
  })
}
export function breakdown(rows){
  return Object.fromEntries(policies.map(arm=>{
    const labels=rows.map(t=>t.contact[arm])
    const pair=field=>{
      const subset=labels.filter(t=>t[field])
      return [subset.filter(t=>t.win).length,subset.length]
    }
    return [arm,{...describe(labels),before:pair('wound'),lostBefore:pair('fatalBefore'),
      reach:pair('reached'),wind:pair('launched'),during:pair('shot'),killDuring:pair('converted')}]
  }))
}
export async function run(n=6,verify=false,threads=2){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,key,plan:old,rows,summary}=book(n)
  const plan={revision,engine:environment(),n,source:key,hash:summary.hash}
  const receipt=digest(plan),folder=join(dir,'contact-'+receipt)
  write(folder,'plan',plan,verify)
  const jobs=rows.map((row,k)=>({key,dir,row,job:old.tasks[k]}))
  const labels=await batch(url,tag,jobs,null,threads)
  const groups=f=>Object.fromEntries([...Map.groupBy(labels,f)].map(([k,g])=>[k,breakdown(g)]))
  const record={receipt,seats:rows.length,trials:rows.length*policies.length,hash:digest(labels),
    batches:groups(t=>t.index),players:groups(t=>t.players),cap:groups(t=>t.town===1?'strict':'modest'),all:breakdown(labels)}
  assert.equal(Object.keys(record.batches).length,n)
  for(const [k,v] of Object.entries({rows:labels,summary:record}))write(folder,k,v,verify)
  console.log(JSON.stringify({receipt,seats:record.seats,trials:record.trials,hash:record.hash}))
}
if(isMainThread&&import.meta.main)await run(Number(process.argv[2]??6),process.argv.includes('--verify'),Number(process.env.HARBOR_WORKERS??2))
