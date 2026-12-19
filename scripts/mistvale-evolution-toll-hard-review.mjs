// Post-game verification for the frozen batch. This module is never
// imported by the policies and never supplies outcomes to a move.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observe} from './mistvale-evolution-truce-hard-exchange.mjs'
import {archive} from './mistvale-evolution-toll-hard-seal.mjs'
import {home,previous,sources} from './mistvale-evolution-toll-hard-games.mjs'
const revision=version([import.meta.url,...['toll-hard-seal','toll-hard-games','truce-hard-exchange']
 .map(t=>'mistvale-evolution-'+t+'.mjs')])
export const groups={
 "flint": "025cf24fb8ee942f4aa19b8ec07f3cf14194540be78caecbb5cf3a9c47416111",
 "ore": "7c046e30db6db9b5a3d92b3d90907abb528979da47124d47da6fdfc405091ab0",
 "gate": "bfc5a421179589620e74093a309d3f7a3c8e6db4b7aae1b61a71c62e91ca5eaf",
 "brush": "a8d4355f2e433bf3d87cd390ba622ccff075a29b1d0b73636ceb5a444f13447a",
 "clay": "6e9794eb8ec46235c3b83cdc32b604257a9c55f80564c0d35955588d09024686",
 "range": "fdd2d2aaeb2f9da6132004fc9108406fe5f5d146786f450469443d3b892e0c3b",
 "grit": "87175b00fa0a649b6bbdfcc168c39dfb6cfa881de70122465844221907a1f2a6",
 "marsh": "88f690d38ef6d2c8bb9f8847e74966d3bcc36f6cd9f487328c86f4d6e385bb12",
 "gem": "e7688e96001b7e8b1492a1334d8b6cc3bb903c83257b34ea26f2f7932b6ea6f5",
 "pale": "26954714f71de5588d1d21a9c7d6acd89974481d544826c5c8e1a9d6bc7e58ee",
 "dark": "44dbedc780544ff956b35333816ece93566721d1aa8d892060669e45d91e6380",
 "first": "2200d4f5ae0acd8527cdf7338b15df1670971728a41e1ab85bf8e85975b92e4e",
 "rise": "0504d4da275deaf4d8b9f3895f4463756541829f90072dacf32269f11234840d"
}
const scripts={raid:['flint','ore','gate','brush'],column:['clay','range','grit'],marsh:['marsh'],
 market:['gem'],quarry:['pale','dark'],short:['first','rise']}
export const recovery='0e4fd6178ae0b96e79be0929ff17ab66828b7d86bb3eb3e0fba869e042b22392'

export async function audit({repeat=false,verify=false}={}){
 const keys=Object.values(groups)
 const r=archive({keys,verify:true})
 assert.equal(r.key,recovery)
 assert.deepEqual(r.training,{total:1024,before:1021,after:1024})
 assert.deepEqual(r.remaining,[])
 assert.equal(Object.keys(groups).length,new Set(keys).size)
 assert.deepEqual(Object.keys(groups).sort(),Object.values(scripts).flat().sort())
 if(repeat){
   for(const [script,groupNames]of Object.entries(scripts)){
     for(const group of groupNames){
       const winners=r.receipts[groups[group]].wins
       if(!winners.length)continue
       const {run}=await import('./mistvale-evolution-toll-hard-'+script+'.mjs')
       const result=run({group,repeat:true})
       assert.equal(result.summary.key,groups[group])
       assert.deepEqual(result.summary.wins,winners)
     }
   }
 }
 const {roots}=sources(),M=runtime(),release=installKnownForts(M)
 const rows=[]
 try{
   const include=(id,arm,data,log=[],source=null)=>{
     const t=roots[id],{job}=t,{seat}=job.proof.row
     const out=observe(M,job,data)
     const split=source?.split??null
     if(split){
        assert.deepEqual(t.data.trace[split.offset],split.before)
        assert.deepEqual(data.trace[split.offset],split.after)
     }
     const local=out.leaders.filter(t=>t.k===seat&&t.unit==='leader')
     const kills=local.filter(t=>!t.after).map(t=>[t.r,t.to,t.target])
     const launch=source?(source.spec.begins??source.start)+source.spec.hold:null
     const visible=log.filter(t=>t.visible).map(t=>t.round)
     const economic=[],items=[]
     for(const [i,[k,r,a]]of data.trace.entries()){
       if(k!==seat)continue
       if(['economy','bond','recruit','hireHero'].includes(a.kind)&&(!launch||r<=launch))economic.push({i,r,...a})
       if(a.kind==='use'||a.kind==='order')items.push({i,r,...a})
     }
     const coupled=[]
     for(const [r,list]of Map.groupBy(log,t=>t.round)){
       const front=new Set(),wing=new Set()
       for(const event of list){
         if(event.reason==='ride')front.add(event.action.id)
         if(event.reason==='wing')wing.add(event.action.id)
         if(event.reason!=='wind')continue
         coupled.push({r,front:[...front],wing:[...wing]})
         front.clear();wing.clear()
       }
     }
     const choices=local.filter(t=>t.r===launch)
     rows.push({id,arm,seat,hash:data.hash,split,firstLogged:log[0],firstMove:log.find(t=>t.reason==='ride'),
      launch,firstLoggedLord:visible.length?Math.min(...visible):null,economic,items,coupled,
      made:economic.filter(t=>t.op==='craft'&&t.type==='tailwind').length,
      used:items.filter(t=>t.r===launch&&t.item==='tailwind').length,
      strikes:Object.fromEntries([...Map.groupBy(choices,t=>t.to)].map(([side,v])=>[side,v.length])),
      local,kills,firstHit:local[0]?.r??null,after:out.rows.filter(t=>t.r>=launch&&t.r<=launch+1),
      result:data.result,win:data.result.winner===seat})
   }
   for(const [id,t]of Object.entries(roots))include(id,'muster',t.data)
   for(const t of r.attempts){
     const {data,log}=packed(join(root,t.file)),group=t.arm.split('-')[0]
     assert.equal(groups[group],t.source)
     const source=read(join(home,t.source,'rows.json')).find(row=>row.arm===t.arm)
     assert.equal(source.link,t.link)
     include(t.id,t.arm,data,log,source)
   }
 }finally{release()}
 const actual=rows.filter(t=>t.arm!=='muster')
 const summary={revision,previous,recovery,groups,scripts,
   runs:actual.length,unique:new Set(actual.map(t=>t.hash)).size,
   changed:actual.filter(t=>t.split).length,hash:digest(rows),
   wins:actual.filter(t=>t.win).map(t=>({arm:t.arm,id:t.id,seat:t.seat,rounds:t.result.rounds,
     split:t.split,made:t.made,used:t.used,strikes:t.strikes,launch:t.launch,kills:t.kills,hash:t.hash}))}
 assert.equal(summary.wins.length,r.solutions.length)
 const folder=join(home,'recovery',recovery)
 write(folder,'playback',rows,verify||repeat)
 write(folder,'review',summary,verify||repeat)
 return summary
}
if(import.meta.main){
 const {values:opts}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}})
 const summary=await audit(opts)
 console.log(JSON.stringify({recovery,attempts:summary.runs,unique:summary.unique,wins:summary.wins.map(t=>t.arm),hash:summary.hash}))
}
