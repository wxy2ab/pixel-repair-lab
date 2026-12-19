// SEARCH loss triage. Verify all paid labels, replay one *precommitted*
// route per seat. No policy generation or alternative combat RNG here.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {digest,home,grid,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {board as opening} from './mistvale-evolution-inlet-shoal-board-view.mjs'
import {board as fifth} from './mistvale-evolution-inlet-shoal-window-view.mjs'
import {root as data,read} from './mistvale-evolution-inlet-lance-harbor-data.mjs'
import {root as evaluation,plan as prior} from './mistvale-evolution-inlet-lance-harbor-eval.mjs'
import {name,root as shadow} from './mistvale-evolution-inlet-lance-harbor-shadow.mjs'
import {arms} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {menu,eligible} from './mistvale-evolution-inlet-lance-delay-policy.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-breakwater-diagnose.mjs')].sort())
export const root=join(home,'lance-breakwater-diagnose',revision)
const count=(xs,f)=>xs.reduce((n,t)=>n+Number(f(t)),0)
const table=(xs,key)=>Object.fromEntries(Array.from(Map.groupBy(xs,key),([k,a])=>[k,a.length]))
const groups=(xs,key,f)=>Object.fromEntries(Array.from(Map.groupBy(xs,key),([k,a])=>[k,f(a)]))
const sameSet=(a,b)=>eq([...a].sort(),[...b].sort())
export function selected(view,ys){
  sameSet(Object.keys(ys),arms)
  for(const y of Object.values(ys))eq(typeof y.win,'boolean')
  return eligible(view)&&arms.every(k=>!ys[k].win)
}
function input(){
  eq(get(evaluation,'plan'),prior)
  eq(prior.split,'search')
  const pages=read(9).slice(21),out=[]
  let chain=digest(prior)
  for(let k=0;k<36;k++){
    const tag=name(k),seal=get(evaluation,tag)
    eq([seal.tag,seal.chain],[tag,chain])
    chain=digest(seal)
    if(k<21)continue
    const p=pages[k-21],ys=p.labels(),rows=get(evaluation,'rows-'+tag),commit=get(evaluation,'commit-'+tag)
    eq([p.tag,p.seal,commit.tag,commit.chain,commit.stamp,seal.commit,seal.rows],
      [tag,commit.seal,tag,seal.chain,digest(get(shadow,tag)),digest(commit),digest(rows)])
    const seats=[]
    for(const [j,{i,seat,terrain,view}] of p.views.entries()){
      const r=rows[j],routes=commit.plans[j].routes
      eq([r.i,r.seat,r.terrain,r.outcomes,r.routes,routes.keep],[i,seat,terrain,ys[j],routes,view.incumbent])
      if(!selected(view,ys[j]))continue
      assert.ok(menu.includes(routes.both))
      seats.push({i,seat,terrain,view,arm:routes.both,ys:ys[j]})
    }
    out.push({tag,seats,source:digest(seal)})
  }
  const final=get(evaluation,'through-9'),seats=out.flatMap(t=>t.seats)
  eq([final.plan,final.chain,out.length,seats.length,new Set(seats.map(t=>t.terrain)).size],
    [digest(prior),chain,15,258,182])
  const plan={revision,split:'search',engine:environment(),harbor:digest(get(data,'plan')),reference:digest(final),
    selection:'No wins across five, eligible R5. Replay the both route locked before each retrospective page.',
    pages:out.map(({tag,source,seats})=>({tag,source,n:seats.length}))}
  return {plan,out}
}
function loader(tag){
  const [group,number]=tag.split('-'),b=Number(number)
  if(group==='grid'){
    const stamp=get(grid,'batch-'+b),dir=join(grid,number,stamp.grid),plan=get(dir,'plan'),rows=get(dir,'rows')
    eq([digest(plan),plan.index,plan.config.split,digest(rows)],[stamp.grid,b,'search',stamp.hash])
    return ({i,seat})=>{
      const j=plan.tasks.findIndex(t=>t.i===i&&t.seat===seat),m=plan.maps.find(t=>t.i===i)
      eq([rows[j].i,rows[j].seat],[i,seat])
      return {m,r:rows[j],fetch:a=>artifact({dir,grid:stamp.grid,plan},j,a)}
    }
  }
  eq(group,'series')
  const p=get(series,'plan'),q=get(series,'ticket-'+b),s=get(series,'closed-'+b)
  eq([p.split,p.provenance.split,q.b,s.b,s.ticket],['search','search',b,b,digest(q)])
  assert.match(p.provenance.variety,/^[a-f0-9]{64}$/)
  const raw=join(home,'variety',p.provenance.variety)
  eq(digest(get(raw,'plan')),p.provenance.upstream)
  let chain=b===1?p.provenance.upstream:get(series,'closed-'+(b-1)).upstream
  const records=new Map()
  for(const [k,i] of q.maps.entries()){
    const j=(b-1)*36+k,h=get(raw,'map-'+(j+1))
    eq([h.j,h.i,h.chain],[j,i,chain]);chain=digest(h)
    records.set(i,h)
  }
  eq(chain,s.upstream)
  return ({i,seat})=>{
    const dir=join(raw,String(i)),h=records.get(i),t=get(dir,'plan'),rows=get(dir,'rows')
    eq([digest(t),t.split,t.map.i,digest(rows),rows[seat].seat],[h.key,'search',i,h.hash,seat])
    return {m:t.map,r:rows[seat],fetch:a=>verified(dir,h.key,t.map,a==='base'?null:seat,a)}
  }
}
function archived(load,sample){
  const {seat,ys,arm,view,terrain}=sample,{m,r,fetch}=load(sample)
  eq([m.terrain,m.players,r.results],[terrain,view.c.n,ys])
  const games={},endings={}
  for(const a of arms){
    const {one,receipt,link}=fetch(a),d=one.data
    eq([link,d.terrain,receipt.hash,receipt.repairs,d.repairs,terminal(d,seat)],
      [r.links[a],terrain,d.hash,0,[],ys[a]])
    games[a]=d
    const z=d.result
    endings[a]={out:z.outAt[seat],timeout:ys[a].timeout,lord:z.lordHP[seat]>0,rounds:z.rounds,hash:d.hash}
  }
  for(const a of arms){
    const round=menu.includes(a)?5:1,d=games[a]
    const offset=t=>t.trace.findIndex(([k,r])=>k===seat&&r===round)
    const n=offset(d)
    assert.ok(n>=0)
    eq([n,d.combat,digest(d.trace.slice(0,n))],
      [offset(games.base),games.base.combat,digest(games.base.trace.slice(0,n))])
  }
  return {m,d:games[arm],endings}
}

// Radius is a geometric warning only. Count current-turn shots only
// after checking both the legal target menu and a weapon preview.
export function observe(M,v){
  eq([v.side,v.config.seed],[0,0])
  const units=v.units.filter(t=>!t.z&&!t.guard&&!t.transport&&t.hp>0)
  const own=units.filter(t=>!t.side),lord=own.find(t=>t.type==='leader')
  if(!lord)return null
  const foe=units.filter(t=>t.side&&(!v.fog||M.explored(v,t)))
  const d=M.distance,near=own.filter(u=>u!==lord&&d(u,lord)<=2)
  const threats=foe.filter(t=>d(t,lord)<=M.stats(t).mp+M.stats(t).reach)
  const direct=threats.filter(t=>M.inReach(v,t,lord))
  const q={round:v.round,hp:lord.hp,low:lord.hp*2<=M.stats(lord).hp,allies:own.length-1,
    nearby:near.length,shield:near.some(u=>['armor','line'].includes(M.formation(u))),
    healer:near.some(u=>M.stats(u).heal>0),visible:foe.length,sides:new Set(foe.map(t=>t.side)).size,
    incoming:threats.length,fronts:new Set(threats.map(t=>t.side)).size,direct:direct.length,
    ranged:threats.filter(t=>M.stats(t).reach>=2).length,
    contact:foe.some(t=>own.some(u=>d(t,u)<=M.stats(t).mp+M.stats(t).reach)),
    fire:0,focus:0,vulnerableLord:false}
  if(!threats.length&&!foe.some(t=>t.type==='leader'))return q
  const targets=foe.filter(t=>threats.includes(t)||t.type==='leader')
  const opportunities=new Map()
  for(const u of own){
    if(u.acted||u===lord||!targets.some(t=>d(t,u)<=M.stats(u).reach))continue
    const legal=M.targets(v,u.id)
    for(const t of targets){
      if(!legal.includes(t.id)||!M.stats(u).attacks.some((_,w)=>M.preview(v,u.id,t.id,w)))continue
      if(t.type==='leader')q.vulnerableLord=true
      if(threats.includes(t))opportunities.set(t.id,(opportunities.get(t.id)??0)+1)
    }
  }
  q.fire=opportunities.size;q.focus=Math.max(0,...opportunities.values())
  return q
}
export function cause(lost,out,timeout){
  if(lost)return lost.kind
  if(out!==null)return 'eliminated'
  return timeout?'aliveAtTimeout':'survived'
}
function replay({M,mask},sample,archive){
  const {m,d,endings}=archive,{i,seat,view,terrain,arm}=sample
  const g=open(m.config),turns=[]
  const observeLive=mask.wrap(v=>({next:()=>observe(M,v)}))
  const live=()=>{
    const v=g.view()
    eq(v.seat,seat);v.config.seed=0
    return v
  }
  let start=true,orphan=false,lost=null,firstContact=null,turn=null,checked=0
  try{
    eq([g.s.rng=g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[d.combat,terrain])
    const lord=g.s.units.find(u=>u.type==='leader'&&u.side===seat)
    assert.ok(lord)
    for(const [offset,[k,r,a]] of d.trace.entries()){
      assert.ok(g.side===k&&g.s.round===r&&g.s.phase==='playing')
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){g.remnantTurns[k]++;orphan=true}
      if(k===seat&&!lost&&(start||a.kind==='end')){
        const v=live(),state=observeLive(v).next(v)
        if(start&&[1,5].includes(r)){
          const f=r===1?opening:fifth
          eq(mask.wrap(s=>({next:()=>f(M,s)}))(v).next(v),r===1?view.x:view.now)
          checked++
        }
        if(start){
          turn={offset,begin:state,end:null,damage:0,attackers:0,strikes:0}
          turns.push(turn)
        }
        if(a.kind==='end')turn.end=state
      }
      const hp=lord.hp,enemy=k!==seat
      const events=g.act(a)
      assert.ok(events)
      if(!lost){
        if(lord.hp<hp){
          firstContact??=r
          if(turn){
            turn.damage+=hp-lord.hp;turn.strikes++
            if(enemy)turn.attackers|=1<<k
          }
        }
        if(lord.hp<=0||!g.s.units.includes(lord)){
          const kind=!enemy&&a.kind==='attack'&&a.id===lord.id?'ownAttack':
            a.kind==='end'?'transition':enemy?'hostile-'+a.kind:'own-'+a.kind
          lost={kind,round:r,offset}
        }
      }
      start=k!==g.side||a.kind==='end'
      if(start)orphan=false
    }
    eq(checked,2)
    eq(g.result(),d.result)
    assert.notEqual(g.s.phase,'playing')
    const {out,timeout,rounds,lord:alive}=endings[arm]
    eq(!!lost,!alive)
    for(const t of turns)t.attackers=t.attackers.toString(2).replaceAll('0','').length
    return {i,seat,terrain,arm,n:m.players,goal:view.c.goal,fog:view.c.fog,endings,
      reason:cause(lost,out,timeout),out,rounds,timeout,lost,firstContact,turns}
  }finally{g.dispose()}
}
function median(values){
  const a=values.filter(Number.isFinite).sort((x,y)=>x-y)
  return a.length?a[Math.floor(a.length/2)]:null
}
export function threat(q){
  if(!q)return 'noTurn'
  if(q.fronts>1)return 'multipleSides'
  if(q.direct)return 'inRange'
  if(q.incoming>=2)return 'converging'
  if(q.incoming)return 'single'
  return q.visible?'outside':'unseen'
}
export function metrics(rows){
  const dead=rows.filter(r=>r.lost),last=dead.map(r=>r.turns.at(-1))
  const events=rows.flatMap(r=>r.turns.map((t,j)=>({...t,fatal:!!r.lost&&j===r.turns.length-1})))
  const describe=xs=>({n:xs.length,hurt:count(xs,t=>t.damage>0),fatal:count(xs,t=>t.fatal)})
  const medianFirst=f=>median(rows.map(r=>r.turns.find(t=>f(t.begin))?.begin?.round))
  return {n:rows.length,boards:new Set(rows.map(t=>t.terrain)).size,causes:table(rows,t=>t.reason),
    out:count(rows,t=>t.out!==null),timeout:count(rows,t=>t.timeout),
    outAtTimeout:count(rows,t=>t.timeout&&t.out!==null),allTimeout:count(rows,t=>Object.values(t.endings).every(y=>y.timeout)),
    lordLost:dead.length,rounds:{contact:medianFirst(q=>q.contact),firstWarning:medianFirst(q=>q.incoming),
      firstDamage:median(rows.map(t=>t.firstContact)),lordLost:median(dead.map(t=>t.lost.round)),
      exit:median(rows.map(t=>t.out)),game:median(rows.map(t=>t.rounds))},
    lastBegin:table(last,t=>threat(t.begin)),lastEnd:table(last,t=>threat(t.end)),
    lastLow:count(last,t=>t.begin.low),lastShoot:count(last,t=>t.begin.fire>0),
    lastFocus:count(last,t=>t.begin.focus>=2),lastMultipleAttackers:count(last,t=>t.attackers>=2),
    newDanger:count(last,t=>!t.begin.incoming&&t.end?.incoming>0),
    beforeContact:count(dead,r=>r.turns.slice(0,-1).some(t=>t.begin.contact)),
    beforeWarning:count(dead,r=>r.turns.slice(0,-1).some(t=>t.begin.incoming)),
    opportunity:count(rows,r=>r.turns.some(t=>t.begin.vulnerableLord)),
    start:groups(events,t=>threat(t.begin),describe),end:groups(events,t=>threat(t.end),describe)}
}
export function summary(rows){
  return {total:metrics(rows),players:groups(rows,r=>r.n,metrics),goal:groups(rows,r=>r.goal,metrics),
    fog:groups(rows,r=>r.fog,metrics)}
}
export function run(mode,n=15){
  assert.ok(['--run','--verify','--read'].includes(mode)&&Number.isInteger(n)&&n>0&&n<=15)
  const write=mode==='--run',unlock=write?lock(root):()=>{}
  let rt
  try{
    const {plan,out}=input(),rows=[]
    save(root,'plan',plan,!write)
    console.log(root,process.pid)
    let chain=digest(plan)
    for(const {tag,seats,source} of out.slice(0,n)){
      const closed=existsSync(join(root,tag+'.json')),key='rows-'+tag
      if(!write)assert.ok(closed)
      let batch
      if(closed&&mode!=='--verify')batch=get(root,key)
      else{
        rt??=runtime()
        const load=loader(tag)
        batch=[]
        for(const t of seats){
          if(write&&existsSync(join(root,'STOP')))return
          batch.push(replay(rt,t,archived(load,t)))
        }
        save(root,key,batch,!write||closed)
      }
      eq(batch.map(t=>[t.i,t.seat,t.arm]),seats.map(t=>[t.i,t.seat,t.arm]))
      const seal={tag,source,chain,rows:digest(batch),stats:metrics(batch)}
      save(root,tag,seal,!write||closed)
      chain=digest(seal);rows.push(...batch)
      console.log(tag,rows.length,JSON.stringify(metrics(rows).causes))
    }
    const result={chain,...summary(rows)}
    if(n===15)save(root,'summary',result,!write)
    console.log(JSON.stringify(result.total))
    return result
  }finally{try{rt?.close()}finally{unlock()}}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv[2],Number(process.argv[3]??15))
}
