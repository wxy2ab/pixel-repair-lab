// Keep-only release candidate. Samples come solely from the search panel
// played after fitting #63. Select by coverage, never by result or length.
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {native,check as replay} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {verified,home as archive,get,pinned} from './mistvale-evolution-cairn-arena.mjs'
import {responses} from './mistvale-evolution-cairn-shelter.mjs'
import {checksum,clean} from './mistvale-evolution-ledger-port-bundle.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {kernel as mobile} from './mistvale-evolution-sally-pack.mjs'
import {file,home,training,kernel,render,standalone,start,fitKey} from './mistvale-evolution-cairn-port-core.mjs'
import {check} from './mistvale-evolution-cairn-port-browser.mjs'

export const series='e38dac3199ef6a86bbdaed5a64cff46516d27f5fdf7af608a6043e34f8bc2b23'
const revision=version([import.meta.url,...['cairn-port-core','cairn-port-browser','cairn-arena','cairn-shelter',
  'cairn-warning','cairn-probability','cairn-position','cairn-formation','cairn-damage',
  'contact-field','known-forts','truce-play','detach-policy','maneuver-stage'].map(t=>'mistvale-evolution-'+t+'.mjs')])

export function keepKernel(){
  const original=kernel(),attack='const sally='+mobile('raider')+'(truce)'
  const entry=clean(start.toString())
  assert.equal(original.split(attack).length,2)
  assert.equal(original.split(entry).length,2)
  const js=original.replace(attack,'').replace(entry,`function start(M,ctx,spec,record=()=>{}){
    const base=truce(M,ctx,spec.intent,()=>'base')
    return shelter(M,ctx,base,spec.model,responses.keep,record)
  }`)
  assert.doesNotMatch(js,/\bsally\b|\bmakeSally\b|modes\.raider|function offer\(/)
  return js
}

export function pack(verify=false){
  const {weights,source}=training('base+keep',fitKey)
  assert.deepEqual([source.last,source.split],[63,'search'])
  const body=keepKernel(),js=standalone(weights,body),data=JSON.stringify(weights)+'\n'
  const {html,hash}=render(weights,body)
  const receipt={revision,name:'keep',hash,file,source,parent:pinned,guard:responses.keep,
    weights:digest(weights),kernel:checksum(body),parameters:checksum(data),html:checksum(html),
    pageBytes:Buffer.byteLength(html),js:checksum(js),bytes:Buffer.byteLength(js),promotion:false}
  const key=digest(receipt),folder=join(home,key)
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [f,content] of Object.entries({[file]:html,'cairn.js':js,'weights.json':data,
    'manifest.json':JSON.stringify(receipt,null,2)+'\n'}))store(folder,f,content,verify)
  return {name:receipt.name,key,folder,receipt,weights}
}

const strata=[[2,'off'],[4,'partial'],[3,'partial'],[2,'all'],[4,'off'],[3,'all']]
export function choose(rows){
  const active=rows.filter(t=>t.counts.rally>0&&t.counts.screen>0)
  const selected=strata.map(([players,fog],j)=>{
    const entry=active.find(t=>t.index===64+j&&t.players===players&&t.fog===fog)
    assert.ok(entry,'Missing rallied and screened example in batch '+(64+j))
    return entry
  })
  return {seats:rows.length,active:active.length,selected}
}

export function fixtures(bundle,verify=false){
  const dir=join(archive,'series',series),plan=get(dir,'plan')
  assert.deepEqual([digest(plan),plan.split,plan.weights,plan.source,plan.model,plan.options.keep],
    [series,'search',pinned,fitKey,digest(bundle.weights.model),{guard:responses.keep}])
  assert.deepEqual(get(dir,'model'),bundle.weights.model)
  const rows=get(dir,'rows'),games=get(dir,'games'),summary=get(dir,'summary')
  assert.deepEqual([summary.key,summary.hash,summary.links,rows.length],[series,digest(rows),digest(games),108])
  assert.ok(plan.maps.every(t=>t.index>=64&&t.index<=69&&t.config.seed>0&&t.config.seed<0x80000000))
  const candidates=rows.map(row=>{
    const g=games.find(t=>t.i===row.i&&t.seat===row.seat&&t.arm==='keep')
    assert.equal(g.link,row.links.keep)
    return {...row,counts:g.counts}
  })
  const {active,seats,selected}=choose(candidates)
  const spec={revision,pack:bundle.key,series,strata,active,seats,
    selected:selected.map(t=>[t.index,t.i,t.seat,t.links.keep])}
  const key=digest(spec),out=join(bundle.folder,'games-'+key)
  write(out,'plan',spec,verify)
  const M=native(),undo=installKnownForts(M),samples=[]
  try{
    for(const row of selected){
      const {index,i,seat}=row,map=plan.maps.find(t=>t.i===i)
      const {link,one,receipt}=verified(dir,series,map,seat,'keep')
      assert.deepEqual([link,map.index,map.config.fog,map.config.sides,one.data.repairs],
        [row.links.keep,index,row.fog,row.players,[]])
      assert.deepEqual(terminal(one.data,seat),row.results.keep)
      assert.deepEqual(replay(M,map,one,seat),receipt)
      const orders=one.orders[seat],events=one.observations.map(t=>t.value)
      assert.ok(events.every(t=>t.stage==='shelter'))
      assert.ok(orders.every(t=>t.stage!=='command/sally'))
      const defensive=orders.filter(t=>t.stage==='command/shelter')
      const kinds=['rally','screen','blessing','reserve','ward']
      const counts=Object.fromEntries(kinds.map(k=>[k,defensive.filter(t=>t.why===k).length]))
      for(const k of kinds)assert.equal(counts[k],row.counts[k]??0)
      assert.ok(counts.rally&&counts.screen)
      assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),defensive.length)
      for(const e of defensive){
        assert.deepEqual(one.data.trace[e.offset],[seat,e.round,e.action])
        if(e.why==='rally')assert.deepEqual([e.action.kind,e.action.skill],['skill','rally'])
        if(e.why==='screen')assert.equal(e.action.kind,'move')
      }
      const stats={...counts,defenses:defensive.length,forecasts:events.length,
        warnings:events.filter(t=>t.threats.length>0).length}
      console.log(index,i,seat,JSON.stringify(stats))
      samples.push({map,index,seat,key,link,game:one,stats})
    }
  }finally{undo()}
  const result=samples.map(({map,index,seat,link,game,stats})=>({index,i:map.i,players:map.config.sides,
    seat,fog:map.config.fog,link,hash:game.data.hash,stats}))
  write(out,'rows',result,verify)
  write(out,'summary',{key,pack:bundle.key,series,hash:digest(result),promotion:false},verify)
  return samples
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  const verify=!!values.verify
  const candidate=pack(verify)
  console.log(candidate.folder)
  const samples=fixtures(candidate,verify)
  const report=await check(candidate,samples,verify)
  if(report.rows.some(t=>t.native.first||t.neutral.first))process.exitCode=1
}
