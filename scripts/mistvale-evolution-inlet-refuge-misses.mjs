// Read only sealed SEARCH records. Sequential positions 0..71 contain
// the same map indices in a different order. No gameplay, fitting or save.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join,basename} from 'node:path'
import {constants,setPriority} from 'node:os'
import {digest,get,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {arms,extra,select,queue,summary} from './mistvale-evolution-inlet-refuge-retry-learn.mjs'
import {offense,defense,score} from './mistvale-evolution-inlet-refuge-all-live.mjs'

const archive={
  base:join(home,'selfplay-loop','f6c04fa122154b2b3aef1c4e855d08239b37d232b559e537a20d20d5d2ebbacd'),
  guard:join(home,'refuge-run','cc0b241445aaff936f083c180cd881bf5b0431c0f4dd57bdb69b9718f7934fb0'),
  six:join(home,'refuge-all','ac45e96d0cb703e371005ca702f2e08a2fdf9cadd9695a3bd3df4b93d69a88ea'),
  twelve:join(home,'refuge-retry','3b33e794795b145b9127360e8c6b55239d103b705ab5ab99109a6a4fdb983427')
}
const eq=assert.deepEqual
const count=(rows,p)=>rows.filter(p).length
const unique=a=>[...new Set(a)]
const num=(x,n)=>+((x*n).toFixed(3))
const scale=(x,n)=>Math.round(x*n)
function inputs(v,d){
  return {
    four:v&&{funds:scale(v[9],140),enemyLord:!!v[11],goalDistance:scale(v[12],30),foes:scale(v[14],12),
      threats:scale(v[15],3),chiefHP:scale(v[17],60),lordHP:scale(v[18],60),sanctum2:!!v[19],
      sanctum4:!!v[20],academy:!!v[21],forge2:!!v[22],loads:[scale(v[25],5),scale(v[26],5)],
      speed:scale(v[27],10),reach:scale(v[28],3)},
    // Only the native prefix up to round 5. Never input to the round 4 choice.
    five:d&&{funds:scale(d[9],140),evade:scale(d[14],45),cone:num(d[15],18),guards:scale(d[16],3),
      danger:num(d[17],35),gap:scale(d[18],30),heal:!!d[19],fort:!!d[20],ranged:scale(d[26],6),
      withinTwo:scale(d[27],4),withinOne:scale(d[28],3)}
  }
}
function profile(q,seat){
  const e=q.one.orders[seat]
  const team=e[0]?.team??[]
  const shots=e.filter(t=>t.action.kind==='attack')
  const use=k=>e.filter(t=>t.action.kind==='use'&&t.action.item===k)
  const paid=use('elixir')
  const unused=paid.filter(t=>!shots.some(p=>p.action.id===t.action.id&&p.round===t.round&&p.offset>t.offset))
  const crafts=e.filter(t=>t.action.op==='craft').map(t=>t.action.type)
  const gear=e.filter(t=>t.action.kind==='equip'||t.action.op==='train').map(t=>t.action.item??t.action.type)
  const trajectory=e.map(({round,action,why,offset,funds,before,after})=>({round,action,why,offset,funds,before,after}))
  return {team,shots:shots.map(t=>[t.round,t.action.id,t.action.target]),crafts,gear,
    elixir:paid.length,noShot:unused.length,horn:use('skyhorn').length,brew:use('hawkbrew').length,
    tailwind:use('tailwind').length,outAt:q.one.data.result.outAt,trajectory}
}
function stage(group,j,seal){
  const dir=join(archive[group],'map-'+j),ticket=get(dir,'ticket'),rows=get(dir,'rows')
  const key=digest(ticket)
  eq([ticket.j,key,digest(rows)],[j,seal.key??seal.link,seal.rows])
  return {dir,key,ticket,rows}
}
function inspect({base,guard,six,twelve},r){
  const {m,model,j,k}=twelve.ticket,{seat,b,v,live,order}=r
  const native=base.one.data
  const prior=six.rows[seat],def=guard.rows[seat]
  eq([r.i,r.n,b,prior.b,prior.v,def.b],[m.i,m.players,terminal(native,seat),b,v,b])
  eq([select(model,v),queue(model,v,b),twelve.ticket.jobs[seat]],[live,order,{seat,b,v,live,order}])
  const results={}
  for(const a of arms){
    const src=extra.includes(a)?twelve:defense.includes(a)?guard:six
    const arm=r.arms[a],q=verified(src.dir,src.key,m,seat,a)
    const {data,orders}=q.one,issued=orders[seat]
    if(src!==twelve)eq(arm,prior.arms[a])
    if(src===guard)eq(arm,def.arms[a])
    eq([q.link,data.combat,q.receipt.repairs,terminal(data,seat),issued.length],
      [arm.link,native.combat,0,arm.y,arm.count])
    if(issued.length){
      const off=issued[0].offset
      eq(data.trace.slice(0,off),native.trace.slice(0,off))
      for(const t of issued)eq(data.trace[t.offset],[seat,t.round,t.action])
    }else eq(data,native)
    results[a]={...profile(q,seat),y:arm.y,rank:order.indexOf(a)+1,score:+score(model[a]?.live,v).toFixed(5)}
  }
  const y=live==='base'?b:results[live].y
  const wins=order.filter(a=>results[a].y.win)
  const status=b.win?(y.win?'held':'lost'):y.win?'rescued':wins.length?'missed':'open'
  return {i:m.i,j,k,n:m.players,seat,fog:m.config.fog,terrain:m.terrain,...inputs(v,def.v),
    b,live,win:y.win,order,status,wins,results}
}
export function read(limit=72){
  assert.ok(Number.isSafeInteger(limit)&&limit>=1&&limit<=72)
  const plans=Object.fromEntries(Object.entries(archive).map(([k,p])=>[k,get(p,'plan')]))
  for(const [key,path] of Object.entries(archive))eq([plans[key].split,plans[key].revision],['search',basename(path)])
  const plan=plans.twelve
  eq([plan.source,plan.unseen,plans.six.source,plans.guard.source],[digest(plans.six),72,digest(plans.base),digest(plans.base)])
  eq(plan.order.slice(0,72).toSorted((a,b)=>a-b),Array.from({length:72},(_,j)=>j))
  let chain=digest(plan),k=0,stats=null
  const records=[],source=[],terrain=new Set()
  for(;k<limit;k++){
    const j=plan.order[k],name='closed-'+k
    if(!existsSync(join(archive.twelve,name+'.json')))break
    const t=get(archive.twelve,name),up=get(archive.six,'closed-'+j)
    const def=get(archive.guard,'closed-'+j),b=get(archive.base,'closed-'+j)
    eq([t.k,t.j,t.chain,t.source,up.j,def.j,b.j,up.source,def.source],
      [k,j,chain,digest(up),j,j,j,digest(b),digest(b)])
    const dir=join(archive.base,'map-'+j),ticket=get(dir,'ticket'),{m}=ticket
    eq([digest(ticket),ticket.j],[b.ticket,j])
    assert.ok(!terrain.has(m.terrain))
    terrain.add(m.terrain)
    eq(!!t.key,m.config.victory==='leaders'&&!m.config.townLimits?.actions)
    if(t.key){
      const twelve=stage('twelve',j,t),six=stage('six',j,up),guard=stage('guard',j,def)
      const base=verified(dir,b.ticket,m,null,'base')
      eq([base.receipt.repairs,twelve.ticket.k,twelve.ticket.chain,twelve.ticket.upstream,
        twelve.ticket.m,six.ticket.m,guard.ticket.m,six.ticket.defense,twelve.rows.map(r=>r.seat)],
        [0,k,chain,digest(up),m,m,m,digest(def),m.seats])
      for(const r of twelve.rows)records.push(inspect({base,guard,six,twelve},r))
      source.push(...twelve.rows)
    }else eq(t.rows,digest([]))
    stats=summary(source)
    eq(stats,t.stats)
    chain=digest(t)
  }
  assert.ok(k>0)
  return {closed:k,chain,records,stats}
}
function counts(rows){
  return Object.fromEntries(['held','lost','rescued','missed','open'].map(k=>[k,count(rows,r=>r.status===k)]))
}
function scan(rows,order){
  const total={rescued:0,polished:0,cost:0}
  for(const r of rows){
    for(const k of order(r)){
      const {y}=r.results[k]
      total.cost+=y.actions
      if(improves(r.b,y)){
        total[r.b.win?'polished':'rescued']++
        break
      }
    }
  }
  return total
}
function selectionChecks(rows){
  const decisions=rows.filter(t=>['missed','lost'].includes(t.status)&&t.live!=='base')
  const changed=(r,f)=>{
    const first=f(r.results[r.live])
    return first!=null&&r.wins.some(k=>f(r.results[k])!=null&&f(r.results[k])!==first)
  }
  const team=t=>t.team.length?t.team.map(q=>q.id??q).join('/'):null
  const values=(key,k)=>unique(rows.map(t=>t[key]?.[k])).sort((a,b)=>a-b)
  return {
    duplicateTraces:rows.reduce((n,t)=>n+arms.length-unique(t.order.map(k=>t.results[k].y.hash)).length,0),
    four:Object.fromEntries(['threats','academy','sanctum4'].map(k=>[k,values('four',k)])),
    five:Object.fromEntries(['fort','guards','heal','evade','withinOne','withinTwo'].map(k=>[k,values('five',k)])),
    activeErrors:decisions.length,changedTeam:count(decisions,r=>changed(r,team)),
    changedShooter:count(decisions,r=>changed(r,t=>t.shots[0]?.[1])),
    noFollowUp:count(decisions,r=>r.results[r.live].noShot>0),
    outsideTeam:rows.flatMap(r=>offense.map(k=>r.results[k])).filter(t=>t.shots.some(s=>!t.team.includes(s[1]))).length,
    unresolved:rows.filter(t=>t.status==='open').map(t=>[t.j,t.seat])
  }
}
export function report({closed,chain,records:rows,stats}){
  const groups={}
  for(const a of arms){
    const data=rows.map(r=>r.results[a]),shots=t=>t.shots.length>0
    groups[a]={wins:count(data,t=>t.y.win),rescued:count(rows,r=>!r.b.win&&r.results[a].y.win),
      lost:count(rows,r=>r.b.win&&!r.results[a].y.win),fired:count(data,shots),
      two:count(data,t=>t.shots.length>=2),twoIDs:count(data,t=>unique(t.shots.map(s=>s[1])).length>=2),
      hornCraft:count(data,t=>t.crafts.includes('skyhorn')),hornUse:count(data,t=>t.horn>0),
      prism:count(data,t=>t.gear.includes('prism')),temper:count(data,t=>t.gear.includes('temper')),
      stranded:count(data,t=>t.noShot>0)}
  }
  const wrong=rows.filter(r=>['lost','missed'].includes(r.status))
  const errors=wrong.map(({j,seat,status,four,live,wins,results})=>({
    j,seat,status,enemyLord:four?.enemyLord,live,wins:wins.map(k=>k+'@'+results[k].rank)
  }))
  const visible={},top={}
  for(const f of [true,false]){
    const seats=rows.filter(r=>r.four?.enemyLord===f)
    visible[f]={...counts(seats),seats:seats.length,top:scan(seats,r=>r.order.slice(0,2))}
  }
  for(const n of [1,2,3,6,12])top[n]=scan(rows,r=>r.order.slice(0,n))
  return {closed,chain,stats,distribution:counts(rows),visible,top,
    fixed:scan(rows,()=>['marksman','pair']),groups,errors,checks:selectionChecks(rows)}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const [j,seat,arm]=process.argv.slice(2)
  if(j!==undefined)assert.ok(Number.isSafeInteger(+j)&&+j>=0&&+j<=71)
  const data=read()
  if(j===undefined)console.log(JSON.stringify(report(data)))
  else{
    const rows=data.records.filter(r=>r.j===+j&&(seat===undefined||r.seat===+seat))
    assert.ok(rows.length,'No eligible sealed SEARCH seat')
    if(arm!==undefined)assert.ok(arms.includes(arm))
    for(const {results,...r} of rows){
      const details=arm?{[arm]:results[arm]}:Object.fromEntries(r.order.map(k=>{
        const {trajectory,...rest}=results[k]
        return [k,rest]
      }))
      console.log(JSON.stringify({...r,results:details}))
    }
  }
}
