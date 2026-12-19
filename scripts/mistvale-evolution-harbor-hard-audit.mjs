// Evidence reader only. All results are reconstructed from saved plays.
// No policy rollout, fresh map or development set is loaded.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,root,version} from './mistvale-evolution-jobs.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {baseline} from './mistvale-evolution-pivot-source.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {id,inspect,combine,home,book as first,prior} from './mistvale-evolution-harbor-hard-games.mjs'
import {book as second} from './mistvale-evolution-harbor-hard-next.mjs'
const revision=version([import.meta.url,...['harbor-hard-games','harbor-hard-next','harbor-hard-policy','harbor-hard-pounce',
  'sentry-atlas','crossfire-index','pivot-source','fork-play'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const get=(folder,k)=>read(join(folder,k+'.json'))
const path=f=>relative(root,f).replaceAll('\\','/')
const active=(t,round)=>t.round===round
export function audit({next=0,verify=false}={}){
 const origin=join(home,'../toll/archive',prior),old=get(origin,'rows')
 const fetch=input(),detail=[],sources=[],games=new Map()
 const books=next?[first(),second(next)]:[first()]
 let seats=old
 const arms=new Set()
 for(const b of books){
   const {dir,key,rows,summary}=b,plan=get(dir,'plan')
   assert.equal(key,digest(plan))
   assert.equal(summary.hash,digest(rows))
   const {selected}=plan
   let merged=selected.map(({t:{i,index,players,terrain,seat,source}})=>({i,index,players,terrain,seat,results:{base:source},wins:[],trials:{}}))
   for(const [j,pass] of summary.passes.entries()){
     const {arm}=pass
     assert.ok(arm.startsWith('harbor-hard-')&&!arms.has(arm))
     arms.add(arm)
     const sub=join(dir,arm),trial=get(sub,'trial'),stage=get(sub,'plan')
     assert.equal(pass.key,digest(stage))
     assert.deepEqual(pass,get(sub,'summary'))
     assert.equal(pass.hash,digest(trial))
     assert.equal(stage.previous,digest(merged))
     assert.equal(stage.key,key)
     assert.equal(stage.j,j+1)
     assert.deepEqual(stage.choices,trial.map(t=>[id(t),t.trials[arm].choice]))
     assert.deepEqual(pass.added,trial.filter(t=>t.wins.length).map(id))
     for(const r of trial){
       const {t,town}=selected.find(v=>id(v.t)===id(r))
       const t0=r.trials[arm],file=join(sub,t.i+'-'+t.seat+'.json.gz')
       if(!games.has(id(t))){
         const src=fetch(t)
         games.set(id(t),{src,old:baseline(t,src).data})
       }
       const {src,old}=games.get(id(t)),{game,request,link}=packed(file)
       assert.equal(request,digest([pass.key,t,src.proof,src.env.config.policy,t0.choice,arm]))
       assert.equal(link,t0.link)
       assert.equal(link,digest([request,game]))
       const {data,log,repairs}=game
       const q=t0.choice.q,{result,first,edits}=inspect(t,old,game,q)
       assert.deepEqual([result,first,edits,repairs.length],[r.results[arm],t0.first,t0.edits,t0.repairs])
       let proof=null
       if(result.win||repairs.length){
         const key='proof-'+t.i+'-'+t.seat
         proof=path(join(sub,key+'.json'))
         assert.deepEqual(get(sub,key),{arm,link,request,hash:result.hash})
       }
       if(result.win)assert.deepEqual(r.wins,[evidence(t,src.proof,arm,file,link,data,result)])
       const own=data.trace.filter(([k])=>k===r.seat)
       const launch=own.filter(([,n])=>n===q.launch)
       const strike=launch.filter(([,,a])=>a.kind==='attack')
       const wind=launch.filter(([,,a])=>a.kind==='use'&&a.item==='tailwind')
       const assigned=log.filter(t=>active(t,q.launch)&&['ride','wing'].includes(t.reason))
       const groups=Object.fromEntries([...Map.groupBy(assigned,t=>t.side)].map(([k,l])=>[k,new Set(l.map(t=>t.action.id)).size]))
       const supply=own.filter(([,n,a])=>n<=q.launch&&a.kind==='economy').map(([,n,a])=>[n,a.op,a.type,a.branch??null,a.amount??null])
       const offsets=data.events.filter(t=>t.stage==='harbor-hard').map(t=>t.offset)
       detail.push({arm,id:id(t),key,players:r.players,town,base:r.results.base,first,edits,proof,policy:q,
         repairs:repairs.length,path:path(file),link,firstLogged:offsets[0]??null,
         last:Math.max(...own.map(([,r])=>r)),supply,launch:q.launch,wind:wind.length,groups,
         strikes:strike.map(([,,a])=>[a.id,a.target]),outAt:data.result.outAt,
         survivors:data.result.survivors,lordHP:data.result.lordHP,result})
     }
     merged=combine(merged,trial,arm)
   }
   assert.deepEqual(merged,rows)
   const union=add(seats,rows)
   seats=union.merged
   assert.deepEqual(union.added.map(t=>t[0]),summary.added)
   sources.push({key,hash:summary.hash,folder:path(dir),passes:summary.passes.map(t=>t.arm),added:summary.added})
 }
 const pending=seats.filter(t=>!t.wins.length).map(id)
 const wins=detail.filter(t=>t.result.win)
 assert.equal(new Set(wins.map(t=>t.id)).size,wins.length)
 assert.equal(wins.length+pending.length,49)
 const body={revision,prior,sources,hash:digest(detail),n:detail.length,unique:new Set(detail.map(t=>t.id+'/'+t.result.hash)).size,
   changed:detail.filter(t=>t.first).length,repairs:detail.reduce((n,t)=>n+t.repairs,0),
   before:491,after:540-pending.length,pending,wins}
 const key=digest(body),dir=join(home,'review',key)
 write(dir,'detail',detail,verify)
 write(dir,'summary',{key,...body},verify)
 console.log(JSON.stringify({key,n:body.n,unique:body.unique,changed:body.changed,repairs:body.repairs,
   after:body.after,wins:wins.map(t=>[t.arm,t.id,t.result.rounds])}))
 return {dir,key,detail,body}
}
if(import.meta.main){
 const {values:v}=parseArgs({options:{next:{type:'string'},verify:{type:'boolean'}}})
 audit({next:Number(v.next??0),verify:v.verify})
}
