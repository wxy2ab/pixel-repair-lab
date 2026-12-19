// Current observer only. No legal-menu probes, simulated commands, persistent
// caches or dependency on the archive. Values are in HP, hexes, move points,
// percentage points for modifiers and 0..1 probabilities for lethal exchanges.
const roles=['lord','line','armor','blade','rider','wing','bow','spell','mend']
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
function group(){
  const g={units:0,hp:0,ready:0,wounded:0,heroes:0,trained:0,gear:0,cloak:0,plume:0,
    ranged:0,quick:0,fly:0,speed:0,reach:0,power:0,rangedPower:0,magic:0,
    favored:0,penalized:0,ground:0,cover:0,evade:0,armor:0,ward:0,charge:0,
    bonus:0,penalty:0,aura:0,tonic:0,healers:0,supported:0,shielded:0,
    wallHeal:0,isolated:0,lordHp:0,lordHeal:0,lordGuard:0,lordEvade:0,
    exposed:0,multiFront:0,focused:0,lordPressure:0,lordDamage:0,lordLethal:0,
    bestFocus:0,mostDamage:0,readyDamage:0,bestNet:0,reachOnly:0,uphill:0,
    downhill:0,fastThreat:0,shots:0,art:0,counter:0,kill:0,loss:0,screen:0,
    advantage:0,disadvantage:0,blocked:0,position:0}
  for(const k of roles)g['role_'+k]=0
  return g
}

// A cheap projection along a line of hex centres, not pathfinding. Impassable
// cells add a detour surcharge. Unknown terrain has a fixed neutral cost and
// cannot award terrain bonuses or qualify a firing line as clear.
function cell(a,b,t){
  const q=a.x+(b.x-a.x)*t,r=a.y-(a.x>>1)+(b.y-(b.x>>1)-a.y+(a.x>>1))*t
  let x=Math.round(q),y=Math.round(r)
  const z=Math.round(-q-r),dx=Math.abs(x-q),dy=Math.abs(y-r),dz=Math.abs(z+q+r)
  if(dx>dy&&dx>dz)x=-y-z
  else if(dy>dz)y=-x-z
  return {x,y:y+(x>>1),z:0}
}
function travel(t,m){
  if(t==='?')return 1.5
  if(t==='m')return 4
  if(t==='w')return m.fly||m.water==='aquatic'?1:m.water==='wade'?m.ford:4
  return t==='f'?m.woods:t==='h'?m.hills:1
}
function corridor(M,a,b,d,tile){
  const gap=Math.max(0,d-Math.max(a.reach,b.reach))
  let va=a.r.mp,vb=b.r.mp
  const mid=cell(a.u,b.u,va/(va+vb)),t=tile(mid)
  // Only sample the likely approach and flanks. The same hidden ground
  // yields the same times even if the underlying map is replaced.
  const left=tile(cell(a.u,mid,.5)),right=tile(cell(b.u,mid,.5))
  va*=2/(travel(left,a.r.mobility)+travel(t,a.r.mobility))
  vb*=2/(travel(right,b.r.mobility)+travel(t,b.r.mobility))
  const eta=gap/(va+vb)
  const land=t==='?'||t==='m'||t==='w'?0:M.groundPower(a.u,t)-M.groundPower(b.u,t)
  return {eta,land,known:+(t!=='?'),cover:+('fhck'.includes(t)),blocked:+('mw'.includes(t)),
    pace:(va-vb)/(va+vb)}
}
function unit(M,s,u,g,tile,clear){
  const r=M.stats(u),role=M.formation(u),mods=M.skillEffects(s,u)
  const p=M.combatProfile(s,u,mods),t=tile(u),ground=M.groundPower(u,t)
  const quick=role==='wing'||role==='rider'||r.mobility.fly||r.mp>=8
  const front=role==='line'||role==='armor',lord=u.type==='leader'
  const ready=!!u.side||!u.acted
  const mp=u.side?r.mp:ready?u.mp:0,canSee=clear(u)
  const evade=canSee?M.evasion(s,u,mods):0
  const spells=[],sp=M.skillPoints(u)
  let reach=r.reach,heal=r.heal?1:0,peak=0,ranged=0,magic=0
  for(const k of M.abilities(u)){
    const f=M.skills[k]
    if(!f||f.spCost>sp)continue
    if(f.kind==='heal')heal=Math.max(heal,f.reach)
    if(f.kind==='attack'){spells.push(f);reach=Math.max(reach,f.reach)}
  }
  const weapons=[]
  for(const w of r.attacks){
    const base=w.damage+(u.order==='charge'?2:0)+(M.favoredTime(s,u)?Math.round(w.damage*.25):0)
    const boost=p.allDamage+(w.magic?p.magicDamage:p.physicalDamage)
    const power=base*w.strikes*(1+clamp(boost,-50,60)/100)
    peak=Math.max(peak,power)
    if(w.magic)magic=Math.max(magic,power)
    if(w.reach>=2)ranged=Math.max(ranged,power)
    weapons.push({w,power})
  }
  const add=n=>{if(n>0)g.bonus+=n;else if(n<0)g.penalty+=n}
  for(const m of mods.list){add(m.power);if(m.until===undefined)g.aura++}
  const tonic=u.tonic&&M.tonicCombat?.(s,u)
  if(tonic){g.tonic++;for(const n of Object.values(tonic))add(n)}
  if(u.order==='charge'){g.charge++;add(2)}
  if(u.order==='ward'){g.ward++;add(15)}
  g.units++;g['role_'+role]++;g.hp+=u.hp;g.ready+=+ready;g.wounded+=+(2*u.hp<r.hp)
  g.gear+=+!!u.gear;g.cloak+=+(u.gear==='cloak');g.plume+=+(u.gear==='phoenix')
  g.heroes+=+!!u.hero;g.trained+=+!!u.training;g.healers+=+(heal>0)
  g.ranged+=+(ranged>0);g.quick+=+quick;g.fly+=+!!r.mobility.fly
  g.speed+=r.mp;g.reach=Math.max(g.reach,reach);g.power+=peak;g.rangedPower+=ranged;g.magic+=magic
  g.ground+=ground;g.favored+=+(ground>0);g.penalized+=+(ground<0)
  g.cover+=+('fhck'.includes(t));g.evade+=evade;g.armor+=(p.physicalDefense+p.magicDefense)/2
  if(lord){g.lordHp+=u.hp;g.lordEvade+=evade}
  return {u,r,role,mods,p,ground,evade,front,lord,ready,quick,reach,mp,spells,heal,weapons,canSee,
    team:g,guards:[],focus:new Map(),best:0}
}
function formation(M,list,sight){
  for(const a of list){
    let near=false,heal=false
    for(const b of list){
      if(a===b||a.u.side!==b.u.side)continue
      const d=M.distance(a.u,b.u)
      if(d<=2)near=true
      if(d===1&&b.front)a.guards.push(b.u)
      if(b.heal>=d&&sight(a.u,b.u))heal=true
    }
    const g=a.team
    g.isolated+=+!near;g.supported+=+heal;g.shielded+=+(a.r.reach>1&&a.guards.length>0)
    g.wallHeal+=+(a.front&&heal)
    if(a.lord){g.lordHeal+=+heal;g.lordGuard+=a.guards.length}
  }
}

// Evaluate every ordinary weapon and available single-target damage effect
// at the current position. No splash damage, extra turns or future SP.
function exchange(M,s,a,b,d){
  let best
  function offer(w,odds,art){
    const net=odds.dealt-odds.taken
    if(!best||net>best.net||net===best.net&&odds.kill>best.kill)best={...odds,net,w,art}
  }
  for(const {w} of a.weapons){
    if(w.reach<d)continue
    const f=M.forecast(s,a.u,b.u,w)
    offer(w,M.exchangeOdds(a.u,b.u,f),false)
  }
  for(const f of a.spells){
    if(f.reach<d)continue
    let power=M.skillInfo(a.u,f.id,undefined,s).power
    if(f.art==='sethi'&&b.mods.list.some(t=>t.kind==='buff'))power+=6
    if(f.art==='tamu'&&b.mods.list.some(t=>t.kind==='debuff'))power+=10
    if(f.art==='corven'&&b.r.mobility.fly)power+=10
    const x=M.skillImpact(s,a.u,b.u,power,f)
    offer(f,{dealt:Math.min(x.expected,b.u.hp),taken:0,kill:b.u.gear==='phoenix'?0:x.killChance,loss:0},true)
  }
  return best
}

// The reach estimate is deliberately separate from current exchange odds.
// Counts by target and attacking faction prevent enemies from lending each
// other support. Every attacker contributes at most one best immediate gain.
function direction(M,s,a,b,d,ray){
  const g=a.team
  let best=-Infinity,advantage=0
  for(const {w,power} of a.weapons){
    const matchup=M.matchup(w,b.u)
    const resistance=w.magic?b.p.magicDefense:b.p.physicalDefense
    const potential=power*clamp(1+(matchup+a.ground-resistance)/100,.35,2)*
      clamp(1-b.evade/100,.6,.98)/(1+Math.max(0,d-w.reach)/a.r.mp)
    if(potential>best){best=potential;advantage=matchup}
  }
  g.advantage+=+(advantage>0);g.disadvantage+=+(advantage<0)
  g.position+=best
  if(d<=a.reach&&!ray)g.blocked++
  if(!a.ready||d>a.mp+a.reach)return best
  const hit=d<=a.reach&&ray&&a.canSee&&b.canSee?exchange(M,s,a,b,d):null
  if(!hit&&!a.mp)return best
  let f=b.focus.get(a.u.side)
  if(!f)b.focus.set(a.u.side,f={n:0,damage:0,shots:0})
  f.n++
  g.fastThreat+=+a.quick
  if(!hit){g.reachOnly++;return best}
  g.shots++;g.art+=+hit.art;g.counter=Math.max(g.counter,hit.taken)
  g.kill=Math.max(g.kill,hit.kill);g.loss=Math.max(g.loss,hit.loss)
  g.bestNet=Math.max(g.bestNet,hit.net)
  g.uphill+=+(hit.net<0);g.downhill+=+(hit.net>0)
  g.screen+=+(!hit.art&&!hit.w.magic&&b.guards.some(u=>M.canScreen(a.u,b.u,u)))
  a.best=Math.max(a.best,hit.dealt)
  f.damage+=hit.dealt;f.shots++
  return hit.net
}
function finish(list){
  for(const a of list){
    const g=a.team
    g.readyDamage+=a.best;g.multiFront+=+(a.focus.size>1);g.exposed+=+(a.focus.size>0)
    let n=0
    for(const f of a.focus.values()){
      g.bestFocus=Math.max(g.bestFocus,f.shots);g.mostDamage=Math.max(g.mostDamage,f.damage)
      n=Math.max(n,f.n)
      if(a.lord){
        g.lordPressure=Math.max(g.lordPressure,f.n)
        g.lordDamage=Math.max(g.lordDamage,f.damage)
        g.lordLethal=Math.max(g.lordLethal,+(f.damage>=a.u.hp&&a.u.gear!=='phoenix'))
      }
    }
    g.focused+=+(n>=2)
  }
}

export function matrix(M,v){
  if(v.side!==0)throw Error('Expected active public FFA view')
  const map=M.mapOf(v),{w,h,tiles}=map.layers?.[0]??map
  const inside=t=>t.x>=0&&t.x<w&&t.y>=0&&t.y<h
  const known=t=>!t.z&&inside(t)&&(!v.fog||M.explored(v,t))
  const tile=t=>known(t)?tiles[t.y][t.x]:'?'
  const clear=u=>!v.fog||tile(u)!=='w'||M.neighbors(u.x,u.y,0).every(t=>!inside(t)||known(t))
  const units=v.units.filter(u=>known(u)&&u.hp>0&&!u.guard&&!u.transport)
  const s=Object.create(v,{units:{value:units}})
  let rows
  function sight(a,b){
    if(M.distance(a,b)===1)return true
    if(!rows){
      rows=tiles
      if(v.fog){
        rows=[]
        for(let y=0;y<h;y++){
          let row=''
          for(let x=0;x<w;x++)row+=known({x,y,z:0})?tiles[y][x]:'m'
          rows.push(row)
        }
      }
    }
    return M.sight(s,a,b,rows)
  }
  const ours=group(),theirs=group(),own=[],foes=[],seen=new Set()
  for(const u of units){
    if(u.side){seen.add(u.side);foes.push(unit(M,s,u,theirs,tile,clear))}
    else own.push(unit(M,s,u,ours,tile,clear))
  }
  formation(M,own,sight);formation(M,foes,sight)
  const x={players:v.config.sides,round:v.round,fog:+!!v.fog,knownSides:seen.size,
    unseenSides:v.config.sides-1-seen.size,wind:v.bag?.tailwind??0,dew:v.bag?.elixir??0,
    refresh:(v.bag?.hourglass??0)+(v.bag?.skyhorn??0),available:v.commands?.[0]?.used?0:v.commands?.[0]?.points??0,
    pairs:own.length*foes.length,nearest:100,lordGap:100,homeGap:100,homeEta:25,
    eta:25,oneRound:0,threeRounds:0,meetCover:0,meetBlock:0,meetKnown:0,meetGround:0,pace:0,
    favorable:0,adverse:0,advantage:0,otherFront:0}
  // A known spawn provides a distance reference in fog, never a sighting.
  for(const p of map.spawns)if(p.side&&!p.z&&p.type==='leader')for(const a of own){
    const d=M.distance(a.u,p)
    x.homeGap=Math.min(x.homeGap,d)
    x.homeEta=Math.min(x.homeEta,Math.max(0,d-a.reach)/a.r.mp)
  }
  for(let j=0;j<foes.length;j++)for(let i=0;i<j;i++){
    const a=foes[j],b=foes[i]
    if(a.u.side!==b.u.side&&M.distance(a.u,b.u)<=Math.max(a.reach+a.r.mp,b.reach+b.r.mp))x.otherFront++
  }
  const values=new Float64Array(81),counts=new Uint32Array(81)
  let weight=0
  for(const a of own)for(const b of foes){
    const d=M.distance(a.u,b.u),ray=d<=Math.max(a.reach,b.reach)&&sight(a.u,b.u)
    const p=corridor(M,a,b,d,tile),w=1/(1+p.eta*p.eta)
    x.nearest=Math.min(x.nearest,d);if(a.lord)x.lordGap=Math.min(x.lordGap,d)
    x.eta=Math.min(x.eta,p.eta);x.oneRound+=+(p.eta<=1);x.threeRounds+=+(p.eta<=3)
    x.meetCover+=w*p.cover;x.meetBlock+=w*p.blocked;x.meetKnown+=w*p.known
    x.meetGround+=w*p.land;x.pace+=w*p.pace;weight+=w
    const net=direction(M,s,a,b,d,ray)-direction(M,s,b,a,d,ray)
    const idx=roles.indexOf(a.role)*9+roles.indexOf(b.role)
    values[idx]+=net;counts[idx]++
    x.favorable+=+(net>0);x.adverse+=+(net<0);x.advantage+=net
  }
  if(weight)for(const k of ['meetCover','meetBlock','meetKnown','meetGround','pace'])x[k]/=weight
  finish(own);finish(foes)
  for(const k of Object.keys(ours)){x['own_'+k]=ours[k];x['foe_'+k]=theirs[k]}
  for(let i=0;i<81;i++)x['duel_'+roles[Math.floor(i/9)]+'_'+roles[i%9]]=values[i]/(counts[i]||1)
  for(const k in x){
    if(!Number.isFinite(x[k]))throw Error('Bad public role signal '+k)
    x[k]=Math.round(x[k]*1e6)/1e6
  }
  return x
}
