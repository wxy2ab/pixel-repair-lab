// Lightweight, read-only view of this precommitted revision. Print DEV
// scores only after all supplementary 540 seats have been sealed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readdirSync} from 'node:fs'
import {home,get,alive,digest} from './mistvale-evolution-inlet-purse-data.mjs'
const ids={
  "escort-trial": "b0811d7e41ffa0dc3efb6ea4394e57a1b74f1a4851e444120aaa4855b246c91e",
  "shelter-trial": "7738df061c63c0ecc171b58ff074a6ff4a3aab309c178a52d995ae54677650e6",
  "shared": "6db28a2fda57b0fc5e2354751b99397cf94511bb8dcde79343c06b8f7874db27",
  "shared-native": "df7bf751789c106bc7f9e28229b4d1eee456238d254e442b618778e9ed88359a",
  "revisit": "2c3ea4bc02753099ad77bcccc50518fc83fc78e730739e4268b487f3d8647861",
  "safety": "bbeb29e9c4a8f21f9f0e6a5c0d6e4922a805829f968eedfb353d7cc3df4c0d73",
  "trial": "e84b7c1830dc6ae6ca3934bbfc01985f867c7b0f49eeab9e80fd59fb5d82dfcc",
  "ledger": "b8b5d2e388fa5e8ab9836d8265e1d43aafcaa8ea8a46fe60779345059ccfd2a5",
  "guard": "2b03bbcc02c22c8cb68a5978afc0ab8415d9c29dcd4bffc2b3691bda4fa33379",
  "forecast": "5a2cf7c4053724621ac277e734850dfb1f886b4875a58b56cb1f29420ecf82d2",
  "delay": "495de1af75cbbe864e848a3de72cad375f2c622512e21c63962a9577fa34eea5",
  "study": "a0d8b83aa6d1e98592c6535be1e33e38c2d4960f852d10ad4d49ecc802b530b5",
  "match": "bcd2ec3612969d5ec1b7227713644c7091fdcc52cda3c4124adb6f3ba1ea02b4",
  "feed": "470115768ca0135ea489c6c44ec19c802e270c36926737e379471ab7c858f547"
}
const dir=k=>k==='feed'?join(home,'..','inlet-crown-feed',ids[k]):join(home,'crown-'+k,ids[k])
const has=(d,k='summary')=>existsSync(join(d,k+'.json'))
const count=(d,pattern)=>readdirSync(d).filter(k=>pattern.test(k)).length
const eq=assert.deepEqual
function progress(d,completed,limit){
  return {completed,limit,state:has(d)?'sealed':alive(d)?'running':'stopped'}
}
function standard(k,limit){
  const d=dir(k),out=progress(d,count(d,/^map-\d+\.json$/),limit)
  if(out.state==='sealed'){
    const summary=get(d,'summary'),rows=get(d,'rows')
    eq([out.completed,digest(rows)],[limit,summary.rows])
    out.result=summary.transfer??summary.stats??summary.other
  }
  return out
}
export function development(d){
  const protocol=get(d,'protocol')
  eq([protocol.split,protocol.ids.length,new Set(protocol.ids).size],['dev',180,180])
  const out=progress(d,protocol.ids.filter(j=>has(d,'done-'+j)).length,180)
  out.frozen=has(d,'plan')
  if(out.state==='sealed'){
    const s=get(d,'summary'),rows=get(d,'rows'),plan=get(d,'plan')
    eq([out.completed,s.key,plan.protocol,plan.models,s.rows,rows.length,s.all.games],
      [180,digest(plan),digest(protocol),digest(get(d,'weights')),digest(rows),540,540])
    out.all=s.all;out.players=s.byPlayers
  }
  return out
}
function revisits(){
  const d=dir('revisit'),out=progress(d,0,32),plan=get(d,'plan'),key=digest(plan)
  const partial=[]
  for(const {i,seat,start} of plan.plans){
    const ordinal=partial.length+1
    if(!has(d,'done-'+ordinal))break
    const row=get(join(d,String(i)),'seat-'+seat)
    eq(get(d,'done-'+ordinal),{i,seat,key,hash:digest(row)})
    eq(row.start,start)
    partial.push(row)
  }
  out.completed=partial.length
  const tries=partial.flatMap(t=>t.attempts)
  out.attempts=tries.length
  out.accepted=tries.filter(t=>t.accepted).length
  out.rejectedLoss=tries.filter(t=>t.before.win&&!t.y.win).length
  if(out.state==='sealed'){
    const summary=get(d,'summary')
    eq([summary.key,summary.rows,summary.stats.n,out.completed],[key,digest(partial),32,32])
    out.result=summary.stats
  }
  return out
}
function sharing(){
  const d=dir('shared-native'),plan=get(d,'plan'),replay=get(dir('shared'),'summary')
  eq(plan.source,digest(replay))
  const out=progress(d,plan.cases.filter(i=>has(d,'verified-'+i)).length,plan.cases.length)
  out.replay=replay.all
  if(out.state==='sealed'){
    const s=get(d,'summary')
    eq([s.plan,s.tests],[digest(plan),plan.cases.map(i=>get(d,'verified-'+i))])
  }
  return out
}
function shelter(task){
  const d=dir(task+'-trial'),plan=get(d,'plan'),key=digest(plan)
  const out=progress(d,count(d,/^case-\d+\.json$/),plan.cases.length)
  const rows=plan.cases.slice(0,out.completed).map(({i,seat,opening,mode,control},j)=>{
    const r=get(d,'case-'+(j+1))
    eq([r.key,r.i,r.seat,r.opening,r.mode,r.control],[key,i,seat,opening,mode,control])
    return r
  })
  out.saved=[...new Set(rows.filter(t=>!t.control&&t.y.win).map(t=>t.i))]
  out.controlLoss=rows.filter(t=>t.control&&t.base.win&&!t.y.win).length
  if(out.state==='sealed'){
    const summary=get(d,'summary')
    eq([out.completed,summary.key,summary.rows,summary.rescued],[40,key,digest(rows),out.saved])
    out.result=summary.stats
  }
  return out
}
export function status(){
  const feed=dir('feed'),fc=dir('forecast'),trial=dir('trial'),study=dir('study')
  const completed=count(feed,/^page-\d+-[234]\.json$/)
  const forecast=progress(fc,0,18)
  for(const n of [2,3,4]){
    const d=join(fc,String(n))
    if(!existsSync(d))continue
    forecast.completed+=count(d,/^closed-\d+\.json$/)
    if(has(d)){
      const {all,vsRate}=get(d,'summary').stats
      forecast[n]={windows:all.n,kills:all.killed,raw:all.raw.brier,rate:all.rate.brier,
        context:all.context.brier,full:all.full.brier,updated:all.updated.brier,vsRate}
    }
  }
  const summary=get(study,'summary'),s=summary.stats
  eq(summary.rows,digest(get(study,'rows')))
  const diagnostic={n:s.n,base:s.prior.previous,wins:{},strict:{}}
  for(const k of ['prior','resources','effects','auto'])diagnostic.wins[k]=s[k].wins
  for(const [k,t] of Object.entries(s.search))diagnostic.strict[k]=t.paired.a
  const match=dir('match')
  const delay=dir('delay')
  const delayed=progress(delay,get(delay,'plan').maps.filter(m=>has(join(delay,String(m.i)),'seat-1')).length,24)
  return {feed:progress(feed,completed,81),forecast,diagnostic,pilot:get(trial,'pilot').all,
    trial:standard('trial',132),guard:standard('guard',132),safety:standard('safety',72),
    delayed,revisit:revisits(),shelter:shelter('shelter'),escort:shelter('escort'),
    sharedNative:sharing(),development:development(match)}
}
if(import.meta.main)console.log(JSON.stringify(status(),null,process.argv.includes('--json')?0:2))
