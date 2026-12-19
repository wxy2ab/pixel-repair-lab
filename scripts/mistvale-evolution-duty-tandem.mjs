// Keep the first line and its auxiliaries intact. Only try a second line
// when the two rears can both cover a common approach and one another's
// shield. This geometry is not a claim of extra engine damage or a hit.
import {firstDuty} from './mistvale-evolution-duty-first.mjs'
import {roster} from './mistvale-evolution-duty-roster.mjs'
import {lineStrike} from './mistvale-evolution-duty-support.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {evaluateMatrix} from './mistvale-evolution-role-moves.mjs'

const at=(s,id,p)=>s.units.find(u=>u.id===id&&!u.side&&u.hp>0&&u.x===p.x&&u.y===p.y&&!(u.z??0))
const pos=p=>({x:p.x,y:p.y,z:0})
const bind=(u,p)=>({...u,...pos(p)})
const order=(id,p)=>({kind:'move',id,...pos(p)})
const legal=(M,s,id)=>landings(M,s,id,{root:true}).filter(p=>
  !p.hold&&!p.z&&!p.special&&(M.mapOf(s).layers?.[0]??M.mapOf(s)).tiles[p.y][p.x]!=='w')

function front(M,s,primary){
  const rear=at(s,primary.gun,primary.rear),wall=at(s,primary.guard,primary.front)
  if(!rear||!wall||M.distance(rear,wall)!==1)return null
  const seen=s.units.filter(u=>u.side&&u.hp>0&&!u.z&&M.canScreen(u,rear,wall))
  const foe=seen.find(u=>u.id===primary.target)??primary.goals[0]?.foe??seen[0]
  if(!foe||!M.canScreen(foe,rear,wall))return null
  const map=M.mapOf(s),{tiles,w}=map.layers?.[0]??map,mask=s.fog?.[0]
  const rows=mask?tiles.map((row,y)=>Array.from(row,(_,x)=>mask[y*w+x]==='0'?row[x]:'m')):tiles
  const range=M.stats(rear).reach
  const line=(a,b,r)=>M.distance(a,b)<=r&&M.sight(s,a,b,rows)
  const covers=(a,p)=>line(a,p,M.stats(a).reach)
  function support(gun,guard){
    if(!M.canScreen(foe,gun,guard)||M.distance(wall,guard)>2||
      !line(rear,guard,range)||!covers(gun,wall))return null
    // Require an actual known approach adjacent to either shield. An
    // occupied friendly cell is not an approach. A visible enemy is.
    let best=null
    for(const b of [wall,guard])for(const p of M.neighbors(b.x,b.y,0)){
      if(!rows[p.y]?.[p.x]||rows[p.y][p.x]==='m'||M.distance(foe,p)>M.distance(foe,b)||
        !line(rear,p,range)||!covers(gun,p)||!M.distance(p,guard)||!M.distance(p,gun)||
        !M.distance(p,wall)||!M.distance(p,rear))continue
      if(s.units.some(t=>!t.side&&t.hp>0&&!M.distance(t,p)&&t.id!==gun.id&&t.id!==guard.id))continue
      if(!best||M.distance(foe,p)<M.distance(foe,best))best=pos(p)
    }
    return best
  }
  return {wall,rear,foe,tiles,support}
}

function assess(M,s,plan,base){
  const board=matrix(M,s),features=evaluateMatrix(board).features
  const danger=features.danger-base.danger,offense=features.offense-base.offense
  const shots=board.pairs.filter(t=>t.a===plan.gun&&t.b>0&&t.forward.legal&&
    t.forward.action.kind==='attack'&&t.forward.net>0&&t.forward.loss<=.19)
  const threats=board.pairs.filter(t=>t.a===plan.gun&&t.b>0&&t.reverse.potential)
  const covered=threats.filter(t=>t.reverse.attack.screens.includes(plan.guard)).length
  if(danger>4||danger>1&&!shots.length||offense-danger< -3||
    threats.some(t=>t.reverse.kill>.3&&!t.reverse.attack.screens.includes(plan.guard)))return null
  return {offense,danger,covered,shots:shots.length}
}

export function secondLine(M,live,primary,used,priorRoles){
  const s=M.v4Visible(live),d=M.distance,f=front(M,s,primary)
  if(!f)return null
  const blocked=new Set([...used,primary.gun,primary.guard])
  const roles=roster(M,live,null,priorRoles),jobs=new Map(roles.map(t=>[t.id,t]))
  const active=s.units.filter(u=>!u.side&&!u.z&&u.type!=='leader'&&u.hp>0&&!u.acted&&u.mp>0&&
    !u.guard&&!u.transport&&!blocked.has(u.id)&&jobs.has(u.id)&&jobs.get(u.id).role!=='recover')
  const shields=active.filter(u=>jobs.get(u.id).screen&&jobs.get(u.id).hpRatio>=.58&&
    d(u,f.wall)<=u.mp+2)
  if(!shields.length)return null
  const guns=active.filter(u=>jobs.get(u.id).hpRatio>=.42&&M.stats(u).reach>=2&&
    d(u,f.wall)<=u.mp+M.stats(u).reach)
  if(!guns.length)return null
  const terrain=(u,p)=>M.groundPower(u,f.tiles[p.y][p.x])
  const options=[],seen=new Map()
  const rearMoves=gun=>{
    if(!seen.has(gun.id))seen.set(gun.id,legal(M,s,gun.id).filter(p=>d(p,f.wall)<=M.stats(gun).reach))
    return seen.get(gun.id)
  }
  for(const b of shields)for(const q of legal(M,s,b.id)){
    if(d(f.wall,q)>2||d(f.rear,q)>M.stats(f.rear).reach)continue
    const wall=bind(b,q)
    for(const a of guns){
      if(a===b)continue
      for(const p of rearMoves(a)){
        if(d(q,p)!==1)continue
        const common=f.support(bind(a,p),wall)
        if(!common)continue
        const advance=d(a,f.foe)+d(b,f.foe)-d(p,f.foe)-d(q,f.foe)
        if(advance<0)continue
        const ground=terrain(a,p)+terrain(b,q)-terrain(a,a)-terrain(b,b)
        const score=.6*advance+.05*ground+.08*jobs.get(a.id).power+jobs.get(b.id).hpRatio+
          (d(f.wall,q)===1?2:0)+(jobs.get(a.id).partner===b.id?1:0)-.15*(p.cost+q.cost)
        options.push({a,b,p,q,score,common,advance})
      }
    }
  }
  if(!options.length)return null
  const base=evaluateMatrix(matrix(M,s)).features
  let best
  for(const {a,b,p,q,score,common,advance} of options.sort((a,b)=>b.score-a.score).slice(0,12)){
    const after=place(s,a.id,p)
    const follow=landings(M,after,b.id).find(t=>!t.hold&&!t.special&&!d(t,q))
    if(!follow)continue
    const plan={gun:a.id,guard:b.id,rear:pos(p),front:pos(q),target:f.foe.id??null,common,
      actions:[order(a.id,p),order(b.id,q)]}
    const estimate=assess(M,place(after,b.id,follow),plan,base)
    if(!estimate)continue
    const value=score+1.2*estimate.covered+.5*estimate.offense-.8*estimate.danger+2*!!estimate.shots
    if(value>0&&(!best||value>best.value))best={...plan,value,base,roles,x:{...estimate,advance,
      promotionLeft:Math.max(0,M.stats(b).xp-(b.xp??0))}}
  }
  return best??null
}

// The second driver is created after the first one has finished on this
// turn. Recalculate the guard's path and the projected exchanges after the
// first move reveals any new enemies. An interruption hands off immediately.
export function extendLine(M,live,event,used,{notify,fallback}){
  const primary=event.plan,plan=secondLine(M,live,primary,used,event.roles)
  if(!plan)return fallback(live)
  let cursor=0,driver
  return {next(v=live){
    while(cursor<4){
      const i=cursor++,s=M.v4Visible(v),f=front(M,s,primary)
      if(!f||v.round!==live.round||v.seat!==live.seat)break
      const gun=at(s,plan.gun,plan.rear)
      if(i>0&&!gun)break
      const stage=['tandemRear','tandemGuard','tandemFire','tandemCounter'][i]
      let action,extra={}
      if(i<2){
        action=plan.actions[i]
        const p=legal(M,s,action.id).find(t=>!M.distance(t,action))
        if(!p)break
        if(i===0)extra={plan}
        else{
          const next=place(s,plan.guard,p),shield=at(next,plan.guard,plan.front)
          const common=shield&&f.support(gun,shield)
          const estimate=common&&assess(M,next,plan,plan.base)
          if(!estimate)break
          extra={common,estimate}
        }
      }else{
        if(!at(s,plan.guard,plan.front))break
        const shot=lineStrike(M,v,plan,plan.roles,i===2?plan.gun:plan.guard)
        if(!shot)continue
        action=shot.action
        extra={shot}
      }
      notify?.({round:v.round,stage,action,...extra})
      return action
    }
    cursor=4
    driver??=fallback(v)
    return driver.next(v)
  }}
}

export function tandem(M,ctx,model,mode='tandem',decide=()=>true){
  if(mode!=='tandem')throw Error('Expected tandem')
  let line,shield,used
  const turn=firstDuty(M,{
    notify:e=>{
      if(e.plan&&e.stage==='rear')line=e
      if(e.stage==='guard')shield=true
      used.add(e.action.id)
      ctx.notify?.(e)
    },
    fallback:v=>line&&shield?extendLine(M,v,line,used,ctx):ctx.fallback(v)
  },model,'first',decide)
  return live=>{
    line=null
    shield=false
    used=new Set()
    return turn(live)
  }
}
