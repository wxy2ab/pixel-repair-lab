// Same order of factions and same rules. Neither of the two new maps
// may affect either model until BOTH layouts have been fully scored.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {controller} from './mistvale-evolution-inlet-roster.mjs'
import {read,root as fit} from './mistvale-evolution-inlet-pivot-fit.mjs'
import {queue} from './mistvale-evolution-inlet-pivot-bank.mjs'
import {audit,observations} from './mistvale-evolution-inlet-pivot-data.mjs'
import {checked,assign,promote,score} from './mistvale-evolution-inlet-pivot-stream.mjs'
import {blend} from './mistvale-evolution-inlet-pivot-forks.mjs'
import {test,models,searchModel,alternatives} from './mistvale-evolution-inlet-pivot-train.mjs'

const revision=version([...sources('mistvale-evolution-inlet-pivot-pairs.mjs')])
export const root=join(home,'pivot-pairs',revision)
const exists=(d,k)=>existsSync(join(d,k+'.json'))
const ordered=(first,options)=>[first,...options.filter(k=>k!==first)]
export function crossover(original,a,b){
  assert.ok(original.guild.win!==original.line.win)
  const arm=original.guild.win?'guild':'line'
  const other=arm==='guild'?'line':'guild'
  function status(r){
    if(r[arm].win)return r[other].win?'both':'same'
    return r[other].win?'reversed':'neither'
  }
  return {arm,sparse:status(a),dense:status(b)}
}
const simplify=t=>Object.fromEntries(Object.entries(t.results).map(([k,y])=>[k,y.win?[y.rounds,y.losses]:y.timeout?'timeout':'loss']))
function play(M,mask,map,dir,parent,heads,check,again){
  const {policies,search,strategy}=heads,{i,config:c}=map
  const group=[c.victory,'limited',map.players].join('/')
  const spec={parent,map,group,split:'search'},key=digest(spec)
  save(dir,'plan',spec,check)
  const ref=runOne(M,mask,map,null,'base',dir,key,null,check,again)
  const rows=map.seats.map(seat=>({seat,links:{base:ref.link},results:{base:terminal(ref.one.data,seat)}}))
  const snaps=observations(M,mask,map,ref,rows)
  const samples=[],records=[],choices=[]
  for(const seat of map.seats){
    const row=rows[seat],snap=snaps[seat],items={}
    const t={index:map.index,i,terrain:map.terrain,...snap,results:row.results}
    const choice=assign(t,policies,search,strategy)
    const order=ordered(choice.extra,alternatives)
    save(dir,'choice-'+seat,{choice,order,invest:snap.invest,enlist:snap.enlist,base:ref.link},check)
    function attempt(label,driver){
      const item=runOne(M,mask,map,seat,label,dir,key,driver,check,again)
      const {data,orders}=item.one
      assert.deepEqual([data.combat,data.repairs],[ref.one.data.combat,[]])
      for(const e of orders[seat])assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
      items[label]=item
      row.links[label]=item.link
      row.results[label]=terminal(data,seat)
    }
    for(const k of order)attempt(k,controller(group,k,{}))
    audit(row,snap,k=>items[k])
    choices.push(choice)
    // Extra branches are not included in the equal-budget panel.
    samples.push({...t,results:{...t.results}})
    if(seat===map.focus){
      const prefix=['caravan','foundry'].includes(choice.extra)?choice.extra:'caravan'
      const trace=items[prefix].one.data.trace
      const cut=trace.findIndex(([s,r])=>s===seat&&r===5)
      if(cut>=0&&digest(trace.slice(0,cut))!==snap.enlist?.prefix){
        for(const k of ['guild','line']){
          const label=prefix+'-'+k
          attempt(label,blend(group,prefix,k))
          const actual=items[label].one.data.trace
          assert.deepEqual(actual.slice(0,cut),trace.slice(0,cut))
          assert.deepEqual(actual[cut].slice(0,2),[seat,5])
        }
      }
    }
    const attempts=Object.entries(row.results).map(([label,y])=>({
      stream:'pivot-pairs',page:'map-'+i,label,y,link:row.links[label]
    }))
    const record={i,seat,...indexSeat(attempts)}
    save(dir,'seat-'+seat,{row,record},check)
    records.push(record)
    if(!check)console.log(JSON.stringify({i,seat,choice,results:simplify(row)}))
  }
  const receipt={key,choices,samples:checked(samples),records,rows}
  save(dir,'closed',receipt,check)
  return receipt
}
export function run(last,verify,again){
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const {key:bank,maps}=queue(),{seal,rows:history}=read()
    const frozen=get(fit,'player')
    assert.equal(get(fit,'summary').player,digest(frozen))
    assert.ok(Number.isSafeInteger(last)&&last>0&&last<=maps.length/2)
    const plan={revision,engine:environment(),opponent,bank,split:'search',source:digest(seal),frozen:digest(frozen)}
    save(root,'plan',plan,verify)
    console.log(root)
    let chain=digest(plan)
    const previous=[],totals={attempts:0,unique:0,covered:0,combinations:0}
    for(let j=1;j<=last;j++){
      const pair=maps.slice(j*2-2,j*2),{from,focus}=pair[0],dir=join(root,'pair-'+j)
      const old=history.find(t=>t.i===from&&t.seat===focus)
      const name='closed-'+j,check=verify||exists(root,name)
      const heads={policies:{...models(history),frozen},search:searchModel(history),strategy:promote(previous)}
      const spec={chain,from,focus,model:digest(heads),history:history.length,pair:pair.map(t=>t.i),split:'search'}
      save(dir,'model',heads,check)
      save(dir,'plan',spec,check)
      const key=digest(spec)
      const pages=pair.map(m=>play(M,mask,m,join(dir,String(m.i)),key,heads,check,again))
      const rows=pages.flatMap(p=>p.samples),choices=pages.flatMap(p=>p.choices)
      const benchmark=test(rows,heads.policies,heads.search)
      const measured=score(rows,choices)
      for(const [k,v] of Object.entries(measured))totals[k]=(totals[k]??0)+v
      for(const p of pages)for(const r of p.records){
        totals.attempts+=r.attempts.length
        totals.unique+=r.traces.length
        totals.covered+=Number(r.frontier.length>0)
        totals.combinations+=Number(r.frontier.length>0&&!Object.values(p.samples[r.seat].results).some(t=>t.win))
      }
      const transfer=crossover(old.results,...pages.map(p=>p.samples[focus].results))
      const receipt={key,pages:pages.map(p=>digest(p)),transfer,measured,benchmark,totals}
      save(root,name,receipt,check)
      chain=digest(receipt)
      console.log(JSON.stringify({j,from,focus,transfer,measured,totals,chain}))
      previous.push(benchmark)
      history.push(...rows)
    }
    if(last===24)save(root,'summary',{chain,totals},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??24),process.argv.includes('--verify'),process.argv.includes('--again'))
