// Reuse all five matched SEARCH outcomes per seat. Fixed references
// and split positions come from the archived portfolio experiment.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {sample,compare,counts} from './mistvale-evolution-inlet-bastion-retry.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

export const arms=['caravan','guild','foundry','line']
const eq=assert.deepEqual
const version=digest(['economic','retry'].map(k=>readFileSync(new URL(
  './mistvale-evolution-inlet-bastion-'+k+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const root=join(home,'bastion-economic',version)
export function inputs(){
  const d=join(home,'pivot-data','51c98ce13f5132c16e0bd76bdbab1c2f6b67a7a6ff89fa7ea00c8641036ace05')
  const old=join(home,'portfolio-fit','d393052fa06da856713d8ff611c53110564ba1b2264d9f92fc08ca1517626226')
  const p=get(d,'plan'),s=get(d,'summary'),ticket=get(old,'ticket'),end=get(old,'summary')
  const dir=join(old,'replay'),report=get(dir,'report'),choices=get(dir,'choices')
  eq([p.split,digest(s),s.plan],['search','d9f991a90d198d8613842831f8c9a28687cfcaeeeb1a1130729c7c24af8175ff',digest(p)])
  eq([digest(end),get(old,'plan').split,end.replay,end.ticket,report.choices],
    ['f09a30d025b9799f3919b18fefe4b5eea1f094598edee2aa119343a9bf6d7860','search',digest(report),digest(ticket),digest(choices)])
  const batches=[],ids=new Set(),land=new Set()
  for(let index=184;index<=210;index++){
    const page=get(d,'batch-'+index),{rows}=page
    eq([digest(page),page.index,rows.length],[s.pages[index-184],index,72])
    for(const [i,group] of Map.groupBy(rows,t=>t.i)){
      const m=group[0]
      assert.ok(!ids.has(i)&&!land.has(m.terrain))
      ids.add(i);land.add(m.terrain)
      eq(group.map(t=>t.seat),Array.from({length:m.invest.players},(_,i)=>i))
      for(const r of group){
        eq([r.index,r.terrain,r.invest.round,r.invest.players],[index,m.terrain,1,group.length])
        eq(Object.keys(r.results).sort(),['base',...arms].sort())
      }
    }
    batches.push(rows)
  }
  eq([ids.size,land.size],[648,648])
  const train=batches.slice(0,17).flat(),cal=batches.slice(17,21).flat(),test=batches.slice(21).flat()
  eq(test.map(t=>[t.i,t.seat,t.results.base]),choices.map(c=>[c.i,c.seat,c.base]))
  return {train,cal,test,choices,selection:ticket.selection,source:digest([s,end])}
}
export function vector({rule,race,invest:x}){
  const v=[Number(rule==='leaders'),...Array.from({length:6},(_,i)=>+(i===race)),
    x.players-2,x.fog,x.full,x.city,x.first,x.actions/2,x.rich/2,x.size/30,x.gap/24,
    x.team/6,x.income/10,x.gold/50,x.ranged/3,x.sheltered/3,x.heal/10,x.free/5,
    x.obstacles/(1+x.known),x.cover/(1+x.known),x.stock_gem/4,x.flow_wood/3,x.flow_metal/3,
    x.caravan_can,x.foundry_can,x.caravan_trade,x.foundry_trade]
  assert.ok(v.every(Number.isFinite))
  return v
}
export function run(verify=false){
  const {train,cal,test,choices,selection,source}=inputs()
  const model=train.map(t=>sample(arms,vector(t),t.results.base,k=>t.results[k]))
  const plan={split:'search',usage:'retrospective',version,source,arms,selection,model:digest(model),
    fit:[184,200],calibration:[201,204],replay:[205,210],train:train.length,cal:cal.length,test:test.length}
  save(root,'plan',plan,verify)
  function predict(t,prior){
    const base=t.results.base,read=k=>t.results[k]
    const result=compare(model,arms,vector(t),base,read,arms.slice(0,2),prior)
    return {i:t.i,seat:t.seat,n:t.invest.players,won:base.win,possible:arms.some(k=>improves(base,read(k))),...result}
  }
  const validation=cal.map(t=>predict(t,arms.slice(0,2))),check=counts(validation)
  save(root,'calibration',{check,validation},verify)
  const rows=test.map((t,j)=>{
    const {a,b}=choices[j].plans[selection[t.results.base.win?'polish':'rescue']]
    return predict(t,[a,b])
  })
  const summary={plan:digest(plan),check,rows:digest(rows)}
  for(const [group,f] of Object.entries({all:()=>true,polish:t=>t.won,rescue:t=>!t.won,
    duel:t=>t.n===2,trio:t=>t.n===3,quartet:t=>t.n===4}))summary[group]=counts(rows.filter(f))
  save(root,'rows',rows,verify);save(root,'summary',summary,verify)
  console.log(root,JSON.stringify({cal:check,all:summary.all,rescue:summary.rescue}))
  return summary
}
if(import.meta.main)run(process.argv.includes('--verify'))
