// A matched intervention after observing high blind-refill rates. Keep the
// earlier scorecard immutable. Verify all new receipts against the same
// terrain, seat, source trajectory and combat stream.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home,read} from './mistvale-evolution-sally-index.mjs'

const revision=version([import.meta.url,'mistvale-evolution-sally-index.mjs','mistvale-evolution-campaign-stats.mjs'])
const prior='9400762673f859fe5c5187c501987e393b6236e12f094d7c36d9c27702d496b3'
const folder='94dfe1553fcb96726b747c67a83cbb50d2940b256cc4b1e3775988cc8016ee1c'
const policies=['base','reserve','raider','confirmed']
const compare=rows=>report(rows,policies)
export function analyze(verify=false){
  const source=join(home,'report',prior),data=get(source,'rows'),base=get(source,'summary')
  assert.deepEqual([digest(get(source,'plan')),digest(data),data.length],[prior,base.hash,378])
  const inputs=[],rows=[]
  const csv=[['batch','map','seat','players','fog',...policies.flatMap(k=>[k+'_win',k+'_rounds',k+'_losses',k+'_timeout',k+'_hash']),
    'confirmed_commands','confirmed_dew','confirmed_shots','confirmed_no_shot','confirmed_tonics','confirmed_horns','confirmed_source']]
  for(let index=43;index<=63;index++){
    const dir=join(home,folder,'batch-'+index),p=get(dir,'plan'),key=digest(p),s=get(dir,'summary'),batch=get(dir,'rows')
    assert.deepEqual([p.index,p.revision,p.split,key,digest(batch),s.repairs,batch.length],
      [index,folder,'search',s.key,s.hash,0,18])
    inputs.push([index,key,s.hash])
    for(const row of batch){
      const t=data[rows.length],{i,seat,players,fog}=t
      for(const k of ['i','seat','players','fog','terrain','combat'])assert.equal(t[k],row[k])
      assert.deepEqual(row.results.base,t.results.base)
      assert.equal(row.links.base,t.links.base)
      const h=read(dir,key,row,'confirmed')
      const es=h.one.observations.map(x=>x.value)
      const strikes=es.filter(e=>e.action.kind==='attack'),shots=strikes.length,rounds=new Set(strikes.map(e=>e.round))
      const used=k=>es.filter(e=>e.action.kind==='use'&&e.action.item===k)
      const dew=used('elixir').length,noStrike=used('elixir').filter(e=>!rounds.has(e.round)).length
      const tonic=used('hawkbrew').length,horn=used('skyhorn').length
      assert.ok(es.every(e=>e.seen))
      const outcome=row.results.confirmed
      if(fog==='off')assert.deepEqual(outcome,t.results.raider)
      const results={...t.results,confirmed:outcome},links={...t.links,confirmed:h.link}
      const audit={...t.audit,confirmed:{commands:es.length,dew,shots,noStrike,tonic,horn}}
      rows.push({...t,results,links,audit,reports:{...t.reports,confirmed:row.reports.confirmed}})
      csv.push([index,i,seat,players,fog,...policies.flatMap(k=>{
        const x=results[k]
        return [+x.win,x.rounds,x.losses,+x.timeout,x.hash]
      }),es.length,dew,shots,noStrike,tonic,horn,h.link])
    }
  }
  const plan={revision,prior,folder,inputs,split:'search'},key=digest(plan),dir=join(home,'report',key)
  const closed=verify||existsSync(join(dir,'summary.json'))
  const diagnostic={}
  for(const name of policies.slice(1)){
    const acts=rows.map(t=>t.audit[name])
    diagnostic[name]={intervened:acts.filter(t=>t.commands).length,fired:acts.filter(t=>t.shots).length}
    for(const k of ['dew','noStrike','tonic','horn','shots'])diagnostic[name][k]=acts.reduce((n,t)=>n+t[k],0)
  }
  const summary={key,n:rows.length,hash:digest(rows),reference:compare(rows),diagnostic,
    fog:Object.fromEntries([...Map.groupBy(rows,t=>t.fog)].map(([fog,g])=>[fog,compare(g).all])),
    newCoverage:rows.filter(t=>!t.results.base.win&&policies.some(k=>t.results[k].win)).length}
  write(dir,'plan',plan,closed)
  write(dir,'rows',rows,closed)
  summary.csv=table(dir,'paired',csv,closed)
  write(dir,'summary',summary,closed)
  return {key,dir,rows,summary}
}
if(import.meta.main){
  const {key,summary:s}=analyze(process.argv.includes('--verify'))
  console.log(JSON.stringify({key,arms:s.reference.all.arms,main:s.reference.all.pairs.confirmedVsBase,diagnostic:s.diagnostic}))
}
