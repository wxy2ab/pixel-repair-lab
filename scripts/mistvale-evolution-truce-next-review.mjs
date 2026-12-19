// Post-hoc evidence only. In-game decisions do not use these observations.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observe} from './mistvale-evolution-truce-hard-exchange.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {target} from './mistvale-evolution-truce-hard-wing.mjs'
import {sealed} from './mistvale-evolution-truce-next-seal.mjs'
import {home,previous} from './mistvale-evolution-truce-next-games.mjs'
const revision=version([import.meta.url,...['truce-next-seal','truce-next-raid','truce-hard-exchange',
 'truce-hard-wing','rally-field-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const source='e00a31a66848c562ab5ddad32ba44acba45123fee53cb2c7779d5e6cc9d7bfae'
function approach(M,job,data){
  const {config,seat}=job.proof.row,g=open(config),rows=[]
  let last
  try{
    for(const [k,r,a]of data.trace){
      if(r>21)break
      if(r>=18&&seat===k&&last!==r){
        const v=g.view()
        v.config.seed=0
        const s=M.v4Visible(v)
        if(!s.units.some(t=>!t.side&&t.type==='leader'))break
        const c=front(M,s),t=target(M,c,'far')
        if(!t)break
        last=r
        const team=c.line.filter(u=>u.hp>0&&!u.guard&&!u.z&&!u.acted&&!u.transport).map(u=>{
          const m=c.range.get(u),distance=M.distance(t.goal,u)
          return {id:u.id,type:u.type,x:u.x,y:u.y,hp:u.hp,distance,reach:m.reach,mp:u.mp,
            shortfall:Math.max(0,distance-u.mp-m.reach)}
        }).sort((a,b)=>a.distance-b.distance)
        rows.push({r,side:t.side,visible:!!t.lord,goal:[t.goal.x,t.goal.y],chief:[c.chief.x,c.chief.y],
          gold:s.gold[0],stock:M.ecoStock(s,0),wind:s.bag.tailwind??0,points:s.commands?.[0]?.points,
          inventory:s.bag,nearby:c.foes.filter(u=>M.distance(c.chief,u)<=10).length,team})
      }
      assert.ok(g.act(a))
    }
    return rows
  }finally{g.dispose()}
}
export function count(trace,k,r){
  const orders=trace.filter(([seat,round])=>seat===k&&round===r).map(t=>t[2])
  const tally={}
  for(const a of orders){
    const tag=[a.kind,a.op,a.item??a.order??a.type].filter(Boolean).join('/')
    tally[tag]=(tally[tag]??0)+1
  }
  return tally
}
export function run({verify=false,replay=false}={}){
  const {games,roots,receipts}=sealed([source])
  const parent=roots['5-50'],{job}=parent
  const plan={revision,source,previous,receipts,parent:parent.link}
  const key=digest(plan),dir=join(home,'review',key)
  write(dir,'plan',plan,verify)
  const M=runtime(),release=installKnownForts(M)
  try{
    const rows=[]
    for(const {arm,data,link,log=[]} of [{arm:'curtain-7',...parent},...games.map(t=>({arm:t.row.arm,...t.sample}))]){
      const rec=verify&&!replay?read(join(dir,arm+'.json')):
        {...observe(M,job,data),publicStart:approach(M,job,data)}
      assert.equal(rec.hash,data.hash);assert.deepEqual(rec.result,data.result)
      write(dir,arm,rec,verify)
      const active=log.filter(t=>t.round>=18)
      const tally=Object.fromEntries([18,19,20,21].map(r=>[r,count(data.trace,rec.seat,r)]))
      const hit=rec.leaders.filter(t=>t.unit==='leader').map(t=>[t.r,t.k,t.to,t.id,t.type,t.hp,t.after])
      const attacks=active.filter(t=>t.reason==='opening').map(t=>[t.round,t.action.id,t.count,t.hp])
      const row={arm,link,hash:data.hash,annotation:digest(rec),result:data.result,hit,attacks,tally,
        near:rec.publicStart.map(t=>[t.r,t.visible,t.wind,t.team.slice(0,5).map(u=>u.distance)])}
      console.log(arm,JSON.stringify([row.hit,row.near]))
      rows.push(row)
    }
    const summary={key,hash:digest(rows),n:rows.length}
    write(dir,'rows',rows,verify);write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
    return {summary,rows}
  }finally{release()}
}
if(import.meta.main)run({verify:process.argv.includes('--verify'),replay:process.argv.includes('--replay')})
