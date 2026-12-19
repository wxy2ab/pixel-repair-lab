import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {replay,readIndex} from './mistvale-evolution-inlet-bastion-index.mjs'
import {replayEnds} from './mistvale-evolution-inlet-corridor-round.mjs'
import {observeThreat} from './mistvale-evolution-inlet-early-threat-policy.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {join} from 'node:path'
import {home,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
export function free(M,v){
  const s=M.v4Visible(v),lord=s.units.find(t=>!t.side&&t.type==='leader')
  const x=observeThreat(M,v)
  if(!x)return
  const moves=landings(M,s,lord.id,{root:true}).filter(p=>!p.hold&&!p.special)
  const stock=M.ecoStock(s,0)
  return {now:x.now,soon:x.soon,adjacent:x.adjacent,free:moves.length,mp:lord.mp,acted:+!!lord.acted,
    rested:s.units.filter(t=>!t.side&&!t.acted&&t.mp>0&&!t.guard).length,order:lord.order??null,
    ward:+(!v.commands[0].used&&v.commands[0].points>=M.commandTypes.ward.cost&&M.recipients(v,lord.id,'ward').length>0),
    wind:s.bag?.tailwind??0,cloak:+(lord.gear==='cloak'),gem:stock.gem,stone:stock.stone}
}
export function run(verify=false){
  const db=readIndex(6),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const rows=[]
  try{
    for(const r of db.records.filter(t=>!t.seat)){
      const data=replay(r,r.attempts[0]).data
      rows.push(...replayEnds(M,mask,r.map,data,free,5,18))
    }
  }finally{mask.close();undo()}
  const killed=rows.filter(t=>t.killed)
  const totals=ts=>Object.fromEntries(Object.entries({
    n:()=>1,shots:t=>t.orders,hurt:t=>t.damage>0,any:t=>t.x.free>0,ally:t=>t.x.rested>0,
    guard:t=>t.x.ward,cloak:t=>t.x.cloak,gem:t=>t.x.gem>0,stack:t=>t.x.adjacent===6,
    inactive:t=>!t.x.now,far:t=>!t.x.soon
  }).map(([k,f])=>[k,ts.reduce((n,t)=>n+Number(f(t)),0)]))
  const hard=killed.filter(t=>!db.seat(t.i,t.seat).frontier.length)
  const plan={key:db.summary.key,split:'search',label:'end before next activation',rows:digest(rows)}
  const d=join(home,'corridor-gaps',digest(plan)),summary={all:totals(rows),killed:totals(killed),hard:totals(hard)}
  save(d,'plan',plan,verify);save(d,'rows',rows,verify);save(d,'summary',summary,verify)
  console.log(d,JSON.stringify(summary))
  console.log(hard.map(({i,seat,round,x})=>[i,seat,round,x.free,x.rested,x.adjacent,x.now,x.soon,x.ward,x.order].join('/')))
}
if(import.meta.main)run(process.argv.includes('--verify'))
