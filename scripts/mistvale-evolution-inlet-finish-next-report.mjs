import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-free-for-all.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {home} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'

const keys=['b3f981d3e6fa299473228e1bd8c26c7acb082966292132991580f709aed9d968','30bafb454680048db55b887e699286d88801ed3d244f575815769382165da2ad','1661cde353d1248c33dc4329c752aa211a4fab713b407eb00a356c1b9e65138c','a7a248b9a2d87a0cbc961e8916ca5e241ff37979e9268bbf64b0e572fc4ab29e']
const root=join(home,'../inlet-finish-next')
function inspect(map,seat,trace){
  const g=open(map.config)
  let attack
  try{
    for(const [i,[actor,round,a]] of trace.entries()){
      const capture=actor===seat&&round===8&&a.kind==='attack'
      if(capture){
        const s=M.v4Visible(g.view()),u=s.units.find(t=>t.id===a.id),enemy=s.units.find(t=>t.id===a.target)
        const x=M.preview(s,a.id,a.target,a.attack),{damage,strikes,chance,crit}=x.attacker
        attack={n:i+1,id:u.id,target:enemy.id,x:u.x,y:u.y,hp:u.hp,enemyHP:enemy.hp,enemyXP:enemy.xp,
          funds:M.v11Orders.funds(s),gear:u.gear,training:u.training,damage,strikes,chance,crit,
          odds:M.exchangeOdds(u,enemy,x)}
      }
      g.act(a)
      if(capture){
        const s=M.v4Visible(g.view()),u=s.units.find(t=>t.id===a.id),enemy=s.units.find(t=>t.id===a.target)
        Object.assign(attack,{alive:!!u,left:enemy.hp,newXP:enemy.xp})
      }
    }
    return attack
  }finally{g.dispose()}
}
const first=new Map(),rows=[]
let probe
for(const key of keys){
  const dir=join(root,key),p=get(dir,'plan'),raw=get(dir,'rows'),s=get(dir,'summary')
  assert.deepEqual([digest(p),digest(raw),p.map.i,p.seat,p.cut,p.split,p.map.config.fog],[key,s.hash,4045,2,316,'search','off'])
  for(const r of raw){
    const {one,receipt,link}=verified(dir,key,p.map,p.seat,r.arm)
    const d=one.data
    assert.deepEqual([d.combat,digest(d.trace.slice(0,p.cut)),d.repairs,receipt.n,link,terminal(d,p.seat)],
      [p.combat,p.prefix,[],r.result.actions,r.link,r.result])
    if(r.arm==='nobuff')probe=inspect(p.map,p.seat,d.trace)
    rows.push({key,arm:r.arm,link,first:r.common+1,result:r.result,duplicateOf:first.get(d.hash)??null,
      shots:r.report.own.filter(t=>t.offset>=p.cut).map(t=>({n:t.offset+1,r:t.round,actor:t.attacker,hp:t.hp,left:t.left}))})
    if(!first.has(d.hash))first.set(d.hash,r.arm)
  }
}
const rejected=get(root,'adjacent-rejected')
const report={map:4045,seat:2,slots:rows.length+rejected.budgetCharged,valid:rows.length,distinct:first.size,
  wins:rows.filter(t=>t.result.win).length,commands:rows.reduce((n,t)=>n+t.result.actions,0),hash:digest(rows)}
assert.deepEqual([report.slots,report.valid,report.distinct,report.wins,report.commands,probe.left],[36,34,25,0,16837,1])
write(root,'index',{report,rejected,probe,rows},process.argv.includes('--verify'))
console.log(JSON.stringify({report,probe}))
