// Follow only complete SEARCH cases. Never touch a producer lock or
// open a trajectory until its whole, four-way comparison is committed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,mkdirSync,readFileSync,unlinkSync,writeFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {home,get,save,alive,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {readIndex as prior,replay} from './mistvale-evolution-inlet-advance-retry-index.mjs'
import {context,openings,recovery,order,learn,quality,recipe} from './mistvale-evolution-inlet-advance-procure.mjs'
import {spec,source,producer,revision,parent,root,ref,evidence,totals,recorded,readIndex,latest} from './mistvale-evolution-inlet-advance-rescue-index.mjs'

const eq=assert.deepEqual
function reserve(){
  const file=join(root,'trainer.pid')
  mkdirSync(root,{recursive:true})
  if(existsSync(file)){
    assert.ok(!alive(root),'Rescue index already running')
    unlinkSync(file)
  }
  const own=String(process.pid)
  writeFileSync(file,own,{flag:'wx'})
  return ()=>{if(readFileSync(file,'utf8')===own)unlinkSync(file)}
}
function tasks(db){
  const p=get(producer,'plan')
  eq([digest(p),p.revision,p.split,p.usage,p.openings,p.recovery,p.archive,p.second],
    [source,revision,'search','offline-only',openings,recovery,db.plan.sources.flow,db.plan.sources.confirm])
  const fit=join(home,'advance-fit','43f355c22b8a470577d45636dd34e569532197edb09de620b58184142b846fa5')
  const result=get(fit,'result')
  eq([result.split,digest(result),result.parent],['search',p.wave,db.plan.sources.pilot])
  const groups=['raid','contact','attrition']
  const jobs=db.records.filter(r=>!r.frontier.length).sort((a,b)=>a.retry-b.retry).map(r=>{
    assert.ok(r.retry&&r.traces.every(y=>!y.win))
    return {i:r.i,seat:r.seat,known:r.traces.map(y=>y.hash).sort(),group:context(r.traces[0])}
  }).sort((a,b)=>groups.indexOf(a.group)-groups.indexOf(b.group))
  eq([jobs.length,jobs],[52,p.jobs])
  return jobs
}
function diff(a,b){
  let j=0
  while(j<a.length&&JSON.stringify(a[j])===JSON.stringify(b[j]))j++
  return j===a.length&&j===b.length?null:{offset:j,was:b[j]??null,now:a[j]??null}
}
function extend(counter,part){
  for(const [k,n] of Object.entries(part))counter[k]+=n
}
function validateCase({n,r,control,key,results,stats,sourceStats,known,stage}){
  const old=new Set(known),out=[],base=control.data
  const offset=r.attempts.length+(stage===2?4:0)
  for(const [j,a] of results.entries()){
    const {arm,link,y}=a,q=recipe(arm)
    const t={page:n,attempt:offset+j,arm,link,ref:ref(n,key,r.seat,arm),from:r.attempts[0].link}
    const one=recorded(r,t,y),b=one.data
    eq(b.combat,base.combat)
    const change=diff(b.trace,base.trace)
    eq([a.diff,a.novel],[change,!old.has(y.hash)])
    if(change)assert.ok(change.now[0]===r.seat&&change.now[1]>=(q.build?1:q.start))
    const {purchases,economy}=evidence(one,r.seat)
    for(const e of purchases){
      if(e.stage==='command/growth')assert.ok(q.build&&e.round<=4)
      else assert.ok(e.round>=q.start&&e.round<=q.end)
    }
    // Preserve the exact distinction made by the producer. Its novelty
    // flag is relative to the start of the panel, not to earlier aliases.
    const weight=Number(!known.includes(y.hash))
    if(weight){
      known.push(y.hash)
      sourceStats.unique++
      sourceStats.wins+=Number(y.win)
    }
    sourceStats.attempts++
    eq(a.purchases,[])
    if(purchases.length)stats.correctedArms++
    extend(stats.tagged,totals(purchases))
    extend(stats.economy,totals(economy))
    out.push({...t,y,diff:change,weight,novelAtStart:a.novel,reportedPurchases:a.purchases.length,
      purchases,economy})
  }
  return out
}

async function synchronize(mode,limit){
  const verify=mode==='--verify',follow=mode==='--follow'
  const db=prior(parent),jobs=tasks(db),solved=new Set(),credit={}
  const raw={panels:0,attempts:0,unique:0,wins:0,rescued:0,first:0,two:0,fixed:0}
  const stats={correctedArms:0,tagged:totals([]),economy:totals([])}
  let chain=source,previous=digest(spec)
  save(root,'plan',spec,verify)
  async function ready(dir,k){
    const file=join(dir,k+'.json')
    while(!existsSync(file)){
      if(verify)throw Error('Missing sealed source '+k)
      if(!follow||existsSync(join(root,'STOP')))return false
      if(!alive(producer)){
        if(existsSync(file))break
        assert.ok(!existsSync(join(producer,'summary.json')),'Missing committed case')
        return false
      }
      await wait(10000)
    }
    return true
  }
  const finish=()=>{
    const out=readIndex(raw.panels)
    eq(out.summary.key,previous)
    console.log(JSON.stringify({verified:raw.panels,complete:out.summary.complete,key:previous,stats:out.summary.stats}))
  }
  for(const stage of [1,2]){
    for(const [j,job] of jobs.entries()){
      if(solved.has(j))continue
      if(raw.panels===limit)return finish()
      const n=raw.panels+1,d=join(producer,'case-'+n)
      if(!await ready(d,'done'))return finish()
      const {i,seat,known,group}=job,r=db.seat(i,seat)
      const ticket=get(d,'plan'),key=digest(ticket),page=get(d,'done')
      const menu=order(credit,group,stage)
      eq(ticket,{chain,i,seat,stage,group,menu,origin:r.attempts[0].link,credit:digest(credit),prior:digest(known)})
      eq(page.results.map(t=>t.arm),menu)
      const control=replay(r,r.attempts[0])
      const results=validateCase({n,r,control,key,results:page.results,stats,sourceStats:raw,known,stage})
      learn(credit,group,page.results)
      const m=quality(results,menu),fixed=quality(results,stage===1?openings:recovery)
      raw.first+=m.first;raw.two+=m.two;raw.fixed+=fixed.two;raw.panels++
      if(m.all){solved.add(j);raw.rescued++}
      eq(page,{chain,key,i,seat,stage,group,results:page.results,credit,stats:raw})
      const saved={n,previous,chain,source:digest(page),ticket:key,i,seat,stage,group,
        origin:r.attempts[0].link,baseline:evidence(control,seat).economy,results,
        stats:{...raw,...stats}}
      const name='page-'+n,exists=existsSync(join(root,name+'.json'))
      previous=digest(saved)
      save(root,name,{key:previous,page:saved},verify||exists)
      chain=saved.source
      if(!exists)console.log(JSON.stringify({n,i,seat,stage,key:previous,corrected:stats.correctedArms,
        commands:stats.tagged.actions,rescued:raw.rescued}))
    }
    const footer='round-'+stage
    if(!await ready(producer,footer))return finish()
    eq(get(producer,footer),{stage,chain,stats:raw,credit})
  }
  if(!await ready(producer,'summary'))return finish()
  const unresolved=jobs.flatMap(({i,seat},j)=>solved.has(j)?[]:[[i,seat]])
  eq(get(producer,'summary'),{chain,stats:raw,credit,unresolved})
  const {summary}=readIndex(raw.panels)
  eq(summary.unresolved.slice().sort(),unresolved.slice().sort())
  save(root,'summary',{...summary,complete:true,chain},verify)
  finish()
}
export async function run(mode,n){
  assert.ok(['--verify','--snapshot','--follow'].includes(mode))
  assert.ok(n===undefined||mode==='--verify'&&Number.isSafeInteger(n)&&n>0&&n<=latest())
  const release=mode==='--verify'?()=>{}:reserve()
  try{await synchronize(mode,n??(mode==='--verify'?latest():Infinity))}
  finally{release()}
}
if(import.meta.main)await run(process.argv[2],process.argv[3]===undefined?undefined:Number(process.argv[3]))
