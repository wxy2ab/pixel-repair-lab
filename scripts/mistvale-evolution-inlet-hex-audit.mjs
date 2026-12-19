// Read sealed SEARCH observations and archived orders only. No engine replay,
// tactics, learned heads or outcome-conditioned selection of maps.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {bank} from './mistvale-evolution-inlet-corridor-fit.mjs'
import {vector} from './mistvale-evolution-inlet-corridor-view.mjs'
import {home,grid,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
const source='08e223c2bf2c717a9982a4d66ff89d9cc7884371cdaa86e9c6988f119280db75'
const danger=join(home,'corridor-danger','642a5d325aab960149072355a441be918f27df25ef959e321a9a9ebd7e0f4bdd')
const paired=join(home,'corridor-pairs','0cc1995b4d8add6d478054353e4ce6db47e1e33ed34922bb5e5286d633a280b4')
const parent=join(home,'resume','b099869d62ba98fbe3e2b254e38195374271059443bffc87e019f0c1815163e0')
const root=join(home,'../inlet-hex-audit')
const distinct=(xs,f)=>new Set(xs.map(f)).size
const count=(xs,f)=>xs.filter(f).length
const by=(xs,key,f)=>Object.fromEntries([...Map.groupBy(xs,key)].map(([k,v])=>[k,f(v)]))
const hist=(xs,k)=>by(xs,k,t=>t.length)
const id=t=>t.i+'/'+t.seat
const fog=x=>!x.base.fog?'off':x.burst.full?'all':'partial'
export function band(x){
  if(!x)return 'missing'
  const b=x.base
  return b.unseen?'blind':b.now?'now':b.soon?'soon':'far'
}
const role=x=>x.field.role
const roundGroup=n=>n<=6?'earlier':n<=10?'7-10':n<=14?'11-14':n<=18?'15-18':n<=22?'19-22':n<=26?'23-26':'27+'

// Attribute only uses by the same opponent before its first ordinary
// attack on this leader. This cannot identify the buff's recipients.
export function window(trace,p){
  eq(trace[p.offset],[p.seat,p.round,{kind:'end'}])
  const actors=new Map()
  let orders=0,wind=false,refill=false
  for(let j=p.offset+1;j<trace.length;j++){
    const [actor,,a]=trace[j]
    if(actor===p.seat)break
    if(!actors.has(actor))actors.set(actor,{wind:false,refill:false,attacked:false})
    const q=actors.get(actor)
    if(a.kind==='use'&&!q.attacked){
      if(a.item==='tailwind')q.wind=true
      if(['tailwind','elixir','hourglass'].includes(a.item))q.refill=true
    }
    if(a.kind==='attack'&&a.target===p.id){
      q.attacked=true
      orders++;wind||=q.wind;refill||=q.refill
    }
  }
  eq(orders,p.orders)
  return {wind,refill,actors:count([...actors.values()],q=>q.attacked)}
}
function original(plan,table,map){
  const {i,terrain}=map,key=plan.stamp.key
  const file=join(parent,String(plan.index),key,'games',i+'-all-base.json.gz')
  const {request,one,receipt,link}=JSON.parse(gunzipSync(readFileSync(file)))
  const {data:g}=one
  eq([request,link,g.terrain,g.repairs,g.hash,g.trace.length],
    [digest([key,i,terrain,null,'base']),digest([request,one,receipt]),terrain,[],receipt.hash,receipt.n])
  const group=table.filter(t=>t.i===i)
  eq(group.map(t=>t.seat),map.seats)
  const y=g.result
  for(const t of group){
    const b=t.results.base
    eq([t.links.base,b.hash,b.win,b.timeout,b.winner,b.rounds],[link,g.hash,y.winner===t.seat,y.reason==='timeout',y.winner,y.rounds])
    eq(y.lordHP[t.seat]===0,y.outAt[t.seat]!==null)
  }
  return g
}
function observations(){
  const db=bank(),points=[],seats=[],maps=[],stamps=[]
  eq(db.source,source)
  const board=new Map([...db.train,...db.cal,...db.test].map(t=>[t.i,t]))
  const end=get(danger,'summary')
  eq(digest(end),source)
  for(let index=184;index<=210;index++){
    const page=get(danger,'batch-'+index),stamp=get(grid,'batch-'+index)
    const dir=join(grid,String(index),stamp.grid),plan=get(dir,'plan'),rows=get(dir,'rows')
    eq([digest(page),page.grid,plan.index,plan.config.split,digest(plan),digest(rows)],
      [end.pages[index-184],stamp,index,'search',stamp.grid,stamp.hash])
    stamps.push(digest(stamp))
    for(const {i} of page.rows){
      const g=board.get(i),map=plan.maps.find(t=>t.i===i),n=g.players
      eq([map.terrain,map.players,map.config.victory,!!map.config.townLimits.actions],[g.terrain,n,'leaders',true])
      const {result,trace}=original(plan,rows,map)
      const meta={index,i,n,fog:map.config.fog,split:index<=200?'train':index<=204?'cal':'test'}
      maps.push({...meta,timeout:result.reason==='timeout',rounds:result.rounds})
      for(const seat of map.seats){
        const win=result.winner===seat,out=result.outAt[seat]
        const ends=g.points.filter(t=>t.seat===seat)
        const last=trace.findLast(([k])=>k===seat)
        const afterEnd=out!==null&&last[2].kind==='end'
        const deathBand=out===null?'alive':afterEnd?roundGroup(last[1]):'own'
        const metaSeat={...meta,seat,win,timeout:result.reason==='timeout',out,deathBand,last:last[1]}
        eq(ends[0]?.round,7)
        eq(count(ends,t=>t.killed),+(afterEnd&&last[1]>=7&&last[1]<=14))
        seats.push({...metaSeat,anyHurt:ends.some(t=>t.damage>0),anyKilled:ends.some(t=>t.killed),
          anyVisible:ends.some(t=>!t.x.base.unseen),anyNow:ends.some(t=>t.x.base.now),first:band(ends[0].x)})
        let seen=false
        for(const t of ends){
          const {x}=t
          eq([fog(x),!!x.base.unseen,!!role(x).foes,!!x.base.exposed],
            [meta.fog,!x.path.visible,!!x.path.visible,!!(x.base.soon&&!x.base.front)])
          points.push({...t,...metaSeat,...window(trace,t),seen,band:band(x),hurt:t.damage>0})
          seen||=!x.base.unseen
        }
      }
    }
  }
  eq([maps.length,distinct(maps,t=>t.i),distinct(seats,id)],[324,324,972])
  return {stamps,points,seats,maps}
}
function totals(xs){
  const hit=xs.filter(t=>t.hurt),dead=xs.filter(t=>t.killed)
  return {n:xs.length,maps:distinct(xs,t=>t.i),seats:distinct(xs,id),won:count(xs,t=>t.win),
    hurt:hit.length,hitMaps:distinct(hit,t=>t.i),hitSeats:distinct(hit,id),hurtWon:count(hit,t=>t.win),
    killed:dead.length,deathMaps:distinct(dead,t=>t.i),wind:count(xs,t=>t.wind),
    hurtWind:count(hit,t=>t.wind),deadWind:count(dead,t=>t.wind),deadRefill:count(dead,t=>t.refill)}
}
function collisions(xs,key){
  const groups=[...Map.groupBy(xs,key).values()]
  function overlap(f){
    const mixed=groups.filter(g=>g.some(f)&&!g.every(f))
    return {mixed:mixed.length,n:mixed.flat().length,positives:count(mixed.flat(),f)}
  }
  return {keys:groups.length,hurt:overlap(t=>t.hurt),killed:overlap(t=>t.killed),won:overlap(t=>t.win)}
}
// Enemy-only coordinates. Own readiness, known geography, seat order and
// time remain available to an actual model even when this signature ties.
function enemyKey(t){
  const {base:b,path:p,field:{terrain:a,role:r}}=t.x
  return JSON.stringify([b.nearest,b.arrive,b.second,b.third,b.now,b.soon,b.flanks,b.ranged,b.open,b.flying,
    b.fast,b.inRange,b.risk,b.burst,b.far,r.foes,r.enemyFront,r.enemyBack,r.enemyGround,r.favorable,r.adverse,
    r.kill,r.risk,r.damage,r.attack,r.danger,r.distance,r.reach,p.attackers,p.slots,p.threat2,p.threat3,p.focus,a.meeting])
}
function report(g){
  const all=g.points,blind=all.filter(t=>t.x.base.unseen),near=all.filter(t=>t.x.base.now)
  const notNear=all.filter(t=>!t.x.base.now)
  const seatSummary=ss=>({n:ss.length,win:count(ss,t=>t.win),hurt:count(ss,t=>t.anyHurt),
    killed:count(ss,t=>t.anyKilled),everVisible:count(ss,t=>t.anyVisible),everNow:count(ss,t=>t.anyNow),
    initial:hist(ss,t=>t.first),death:hist(ss,t=>t.deathBand)})
  const outcome=t=>t.win?'win':t.timeout?'timeout':'loss'
  const sides=by(g.maps,m=>m.n,maps=>{
    const pts=all.filter(t=>t.n===maps[0].n),seats=g.seats.filter(t=>t.n===maps[0].n)
    const feature={
      exposed:t=>t.x.base.exposed,immediate:t=>t.x.base.now>0,withinTwo:t=>t.x.base.soon>0,
      staticDamage:t=>role(t.x).damage>0,stationaryDuel:t=>role(t.x).risk>0,
      path1:t=>t.x.path.threat1>0,path3:t=>t.x.path.threat3>0,
      mixedFront:t=>role(t.x).cross>0,healer:t=>role(t.x).leaderHeal>0,
      meeting:t=>t.x.field.terrain.meeting>0,shield:t=>t.x.base.front>0}
    const features=Object.fromEntries(Object.entries(feature).map(([k,f])=>[k,totals(pts.filter(f))]))
    return {maps:maps.length,timeoutMaps:count(maps,t=>t.timeout),seats:seatSummary(seats),
      outcome:by(seats,outcome,seatSummary),frames:totals(pts),features,
      outsideNormal:totals(pts.filter(t=>!t.x.base.now)),band:by(pts,t=>t.band,totals),
      byFog:by(pts,t=>t.fog,ts=>({all:totals(ts),band:by(ts,t=>t.band,totals)})),
      byOutcome:by(pts,outcome,ts=>by(ts,t=>t.band,totals)),
      splits:by(pts,t=>t.split,totals),timing:by(pts,t=>roundGroup(t.round),totals),
      windows:by(pts,t=>t.round,totals),screen:by(pts,t=>[t.band,+!!t.x.base.front].join('/'),totals)}
  })
  return {sides,all:totals(all),near:totals(near),outsideNormal:totals(notNear),
    blind:totals(blind),priorContact:by(blind,t=>t.seen,totals),visibility:by(all,t=>t.band,totals),
    collisions:{enemy:collisions(blind,enemyKey),
      stratified:collisions(blind,t=>JSON.stringify([t.n,t.round,t.fog,enemyKey(t)])),
      surge:collisions(blind,t=>JSON.stringify(vector('surge',t.x)))},
    byOutcome:by(all,t=>t.hurt?'hurt':'noDamage',ts=>hist(ts,t=>t.band)),
    events:{strikes:all.reduce((s,t)=>s+t.strikes,0),skills:all.reduce((s,t)=>s+t.skills,0),
      noDamageDeaths:count(all,t=>t.killed&&!t.hurt),multipleAttackSides:totals(all.filter(t=>t.actors>1))}}
}
function pairs(){
  const p=get(paired,'plan'),s=get(paired,'summary'),rows=get(paired,'rows')
  eq([digest(s),s.plan,p.inputs,p.split,p.modes,rows.length,distinct(rows,id),distinct(rows,t=>t.i)],
    ['ba838a05e761753f073fef4fd50df6b200cc0798f300994512ae8d13e537e1b8',digest(p),digest(rows),'search',
      ['ward','ring','escort','roam'],96,96,48])
  for(const t of rows)if(t.x)eq([t.x.base.round,t.x.base.players],[7,2])
  const countPairs=xs=>{
    const rescue=t=>!t.base.win&&p.modes.some(a=>t[a].win)
    const drop=t=>t.base.win&&p.modes.some(a=>!t[a].win)
    return {n:xs.length,win:count(xs,t=>t.base.win),maps:distinct(xs,t=>t.i),change:count(xs,t=>p.modes.some(a=>t[a].hash!==t.base.hash)),
      newTraces:xs.reduce((n,t)=>n+new Set(['base',...p.modes].map(a=>t[a].hash)).size-1,0),
      rescue:count(xs,rescue),drop:count(xs,drop),rescueMaps:distinct(xs.filter(rescue),t=>t.i),dropMaps:distinct(xs.filter(drop),t=>t.i)}
  }
  const banded=by(rows,t=>band(t.x),countPairs)
  eq(count(rows,t=>t.x),s.eligible)
  return {source:digest(s),all:countPairs(rows),band:banded,
    byFog:by(rows,t=>t.x?fog(t.x):'missing',countPairs),
    byMode:Object.fromEntries(p.modes.map(a=>[a,{saved:count(rows,t=>!t.base.win&&t[a].win),lost:count(rows,t=>t.base.win&&!t[a].win)}])),
    byRole:by(rows,t=>!t.x?'missing':role(t.x).damage?'static':t.x.path.threat1?'moving':'remote',countPairs)}
}
export function run(verify=false){
  const data=observations(),pilot=pairs()
  const plan={split:'search',usage:'retrospective',source,paired:pilot.source,grid:digest(data.stamps),
    window:[7,14],revision:digest([import.meta.url,...['fit','view'].map(k=>'./mistvale-evolution-inlet-corridor-'+k+'.mjs')]
      .map(s=>readFileSync(new URL(s,import.meta.url),'utf8').replaceAll('\r\n','\n')))}
  const folder=join(root,digest(plan))
  const summary={plan:digest(plan),...report(data),pairs:pilot}
  save(folder,'plan',plan,verify)
  save(folder,'summary',summary,verify)
  save(folder,'seal',{plan:digest(plan),summary:digest(summary)},verify)
  console.log(folder,digest(summary))
  return summary
}
if(import.meta.main)run(process.argv.includes('--verify'))
