// Verify every native receipt before aggregating. All inputs are training
// games. Neither this script nor the controllers load any reserved boards.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {load} from './mistvale-evolution-bay-data.mjs'
export const home=join(root,'training/mistvale/evolution/sally')
export const runs={
  pilot:['be8eafd74b5090f132f3150fc176ee1e56cf03af0355b79e381763dc814a323d',45],
  strike:['39bb5f8543b8b76335ce9d0426131859a8caec7cfb86e75d815a1fa5bae2badf',45],
  chance:['d8c001a1e47d0359356f1f9619cfeb2a29c50158b2641590ee2133754adc2b8c',63]
}
const revision=version([import.meta.url,...['fork-play','bay-data','campaign-stats','toll-archive'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const count=(rows,f)=>rows.reduce((n,r)=>n+Number(!!f(r)),0)
export function read(dir,key,row,arm){
  const {i,seat,combat,terrain}=row
  const h=packed(join(dir,'games',i+'-'+seat+'-'+arm+'.json.gz'))
  assert.equal(h.request,digest([key,{i,seat,arm,combat}]))
  const {one,receipt,link}=h,d=one.data
  assert.equal(link,digest([h.request,one,receipt]))
  assert.equal(row.links[arm],link)
  assert.deepEqual([receipt.hash,receipt.n,receipt.repairs,d.terrain,d.combat],
    [d.hash,d.trace.length,d.repairs.length,terrain,combat])
  assert.deepEqual(terminal(d,seat),row.results[arm])
  for(const {offset,value:e} of one.observations){
    assert.deepEqual(d.trace[offset],[seat,e.round,e.action])
    if(e.action.kind==='attack')assert.ok(e.seen)
  }
  if(!one.observations.length)assert.equal(d.hash,row.results.base.hash)
  return h
}
function events(h){
  const obs=h.one.observations.map(t=>t.value)
  const seen=new Set(obs.filter(t=>t.seen).map(t=>t.round))
  const shots=obs.filter(t=>t.reason==='strike')
  const reached=new Set(shots.map(t=>t.round))
  const use=k=>obs.filter(t=>t.action.kind==='use'&&t.action.item===k)
  const dew=use('elixir'),horn=use('skyhorn'),blind=dew.filter(t=>!t.seen)
  return {commands:obs.length,shots:shots.length,first:shots[0]?.round??null,
    dew:dew.length,scout:blind.length,scoutUnseen:count(blind,t=>!seen.has(t.round)),
    noStrike:count(dew,t=>!reached.has(t.round)),horn:horn.length,tonic:use('hawkbrew').length,
    lead:obs[0]?.round??null}
}
function diagnostics(rows,arms){
  return Object.fromEntries(arms.map(a=>{
    const entries=rows.map(t=>t.audit[a]),sum=k=>entries.reduce((v,r)=>v+r[k],0)
    return [a,{played:entries.length,intervened:count(entries,t=>t.commands),fired:count(entries,t=>t.shots),
      winsAfterFire:count(rows,r=>r.audit[a].shots&&r.results[a].win),blind:count(entries,t=>t.scout),
      ...Object.fromEntries(['shots','dew','scout','scoutUnseen','noStrike','horn','tonic'].map(k=>[k,sum(k)]))}]
  }))
}
export function analyze(run,verify=false){
  const [folder,last]=runs[run]
  const inputs=[],rows=[],csv=[['batch','map','seat','players','fog','arm','win','timeout','rounds','losses',
    'lead','first','shots','dew','scout','scoutUnseen','noStrike','horn','tonic','hash','source']]
  let arms
  for(let index=43;index<=last;index++){
    const dir=join(home,folder,'batch-'+index),p=get(dir,'plan'),key=digest(p),ref=load(index)
    const source=get(dir,'rows'),summary=get(dir,'summary')
    assert.deepEqual([p.index,p.revision,p.split,p.weights,p.source,key,digest(source),source.length],
      [index,folder,'search',ref.weights,ref.hash,summary.key,summary.hash,18])
    inputs.push({index,key,rows:summary.hash})
    arms??=Object.keys(p.modes)
    assert.deepEqual(Object.keys(p.modes),arms)
    for(const [j,r] of source.entries()){
      const base=ref.rows[j],audit={}
      assert.deepEqual([r.i,r.seat,r.terrain,r.links.base,r.results.base],[base.i,base.seat,base.terrain,base.links.base,base.results.base])
      for(const arm of arms){
        const h=read(dir,key,r,arm),v=audit[arm]=events(h),g=r.results[arm]
        assert.equal(v.first,r.reports[arm].first)
        csv.push([index,r.i,r.seat,r.players,r.fog,arm,+g.win,+g.timeout,g.rounds,g.losses,
          v.lead,v.first,v.shots,v.dew,v.scout,v.scoutUnseen,v.noStrike,v.horn,v.tonic,g.hash,h.link])
      }
      rows.push({...r,audit})
    }
  }
  const plan={revision,run,folder,inputs,split:'search'},key=digest(plan),dir=join(home,'report',key)
  const closed=verify||existsSync(join(dir,'summary.json'))
  const compare=xs=>report(xs,['base',...arms])
  const summary={key,hash:digest(rows),n:rows.length*arms.length,repairs:rows.reduce((n,t)=>n+
    Object.values(t.reports).reduce((a,r)=>a+r.repairs,0),0),reference:compare(rows),
    follow:last>45?compare(rows.filter(t=>t.index>=46)):null,
    fog:Object.fromEntries([...Map.groupBy(rows,t=>t.fog)].map(([fog,g])=>[fog,compare(g).all])),
    audit:diagnostics(rows,arms)}
  write(dir,'plan',plan,closed)
  write(dir,'rows',rows,closed)
  summary.csv=table(dir,'actions',csv,closed)
  write(dir,'summary',summary,closed)
  return {key,dir,plan,rows,summary}
}
if(import.meta.main)for(const run of Object.keys(runs)){
  const {key,summary:s}=analyze(run,process.argv.includes('--verify'))
  console.log(JSON.stringify({run,key,n:s.n,repairs:s.repairs,wins:s.reference.all.arms,audit:s.audit}))
}
