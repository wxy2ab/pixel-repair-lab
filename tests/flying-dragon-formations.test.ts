import assert from 'node:assert/strict'
import test from 'node:test'
import { Battle } from '../src/web/minigames/flying-dragon-legion/engine'
import { UNITS } from '../src/web/minigames/flying-dragon-legion/content'
import { Sortie } from '../src/web/minigames/flying-dragon-legion/sortie'
import { bound } from '../src/web/minigames/flying-dragon-legion/maneuvers'
import { mobilize } from '../src/web/minigames/flying-dragon-legion/reserves'
import { countQueues, orders, stations } from '../src/web/minigames/flying-dragon-legion/crossings'
import { bridgeStation } from '../src/web/minigames/flying-dragon-legion/formations'
import { attackRoad, assignColumns, defenceRoad, defendColumns } from '../src/web/minigames/flying-dragon-legion/columns'
import { MAPS, H } from '../src/web/minigames/flying-dragon-legion/maps'

function plain() {
  const side = { gold:0, eco:0, points:0, slots:0 }
  return new Battle({map:'meadow', metresPerCell:2, sides:[side,side]},67)
}

test('the vanguard starts clear and keeps both wings on their own side of each bridge',()=>{
  const game=new Sortie({n:1}), b=game.battle
  const companies=new Set(Array.from({length:b.top},(_,i)=>b.formationOf(i)!))
  assert.equal(companies.size,14)
  const riders=[...companies].filter(c=>c.drill==='wedge' && c.side===0)
  assert.equal(riders.length,4)
  const initial=riders.map(c=>c.wing)
  for(let i=0;i<b.top;i++){
    assert.ok(b.passable(b.side[i],b.x[i],b.y[i]))
    for(let j=0;j<i;j++) assert.ok(Math.hypot(b.x[j]-b.x[i],b.y[j]-b.y[i])>=.8)
  }
  assert.equal(game.issue(['build',0,'talons']),null)
  assert.equal(game.issue(['build',1,'galers']),null)
  assert.equal(game.issue(['pilot']),null)
  for(let i=0;i<21;i++)game.advance()
  riders.forEach((c,n)=>{
    const bridge=b.field.bridges[c.road]
    assert.equal(c.wing,initial[n])
    assert.equal(c.maneuver,1)
    assert.ok((c.y-bridge.at[1])*c.wing>.8)
    assert.ok(c.members.every(i=>b.flank[i]===c.wing && b.rushing[i]>.9))
  })
})

for(const wing of [1,-1])test('riders wheel, charge and reach the ranged rear on wing '+wing,()=>{
  const b=plain()
  const company=b.deploy('wolf',0,24,23,5,0,3,0,wing)!
  b.deploy('warden',1,35,23,8,0)
  const archers=b.deploy('gunner',1,39,23,5,0)!
  // A lethal impact clears formationOf before the fixed step returns.
  const generation=new Map(archers.members.map(i=>[i,b.gen[i]]))
  b.drawing=true
  let far=0, rush=0
  const hits=new Set<number>(), phases=new Set<number>()
  for(let t=0;t<120;t++){
    b.step()
    phases.add(company.maneuver)
    far=Math.max(far,(company.y-23)*wing)
    for(const i of company.members){
      if(b.formationOf(i)!==company)continue
      rush=Math.max(rush,b.rushing[i])
    }
    // Only these five riders can hurt the enemy back line in this fixture.
    for(const j of archers.members)if(generation.get(j)===b.gen[j] && b.hp[j]<b.max[j])hits.add(j)
  }
  assert.deepEqual([...phases].slice(0,5),[1,2,3,4,5])
  assert.ok(company.rounds>=1)
  assert.ok(far>3 && rush>.95)
  assert.ok(hits.size>=2)
  assert.ok(b.fx.some(e=>e.k==='slam'))
})

test('a checkpoint in mid-charge preserves the same company references and the next impacts',()=>{
  const b=plain()
  b.deploy('wolf',0,24,23,5,0,3,0,1)
  b.deploy('warden',1,35,23,8,0)
  b.deploy('gunner',1,39,23,5,0)
  for(let t=0;t<12;t++)b.step()
  const saved=b.checkpoint(), copy=Battle.resume(saved)
  assert.equal(copy.formationOf(0),copy.formationOf(4))
  assert.notEqual(copy.formationOf(0),b.formationOf(0))
  for(let t=0;t<60;t++){b.step();copy.step()}
  assert.deepEqual(copy.checkpoint(),b.checkpoint())
})

test('regrouping riders disengage, run up again and hit once per charge after a restore',()=>{
  const b=plain()
  const wing=b.deploy('wolf',0,24,23,5,0,3,0,1)!
  b.deploy('warden',1,35,23,8,0)
  b.deploy('gunner',1,39,23,5,0)
  for(let t=0;t<90 && wing.maneuver!==4;t++)b.step()
  assert.equal(wing.maneuver,4)
  const copy=Battle.resume(b.checkpoint())
  const turn=new Map<number,number>()
  let repeat=false
  for(let t=0;t<90;t++){
    for(const i of wing.members){
      if(b.formationOf(i)!==wing)continue
      assert.ok(b.charges[i]<=wing.rounds+1)
      if(b.regroup[i]){
        assert.equal(b.fighting[i],0)
        turn.set(i,b.x[i])
      }
      const from=turn.get(i)
      if(b.charges[i]>1 && from!==undefined && b.x[i]-from>=2.1)repeat=true
    }
    b.step()
    copy.step()
  }
  assert.ok(repeat)
  assert.deepEqual(copy.checkpoint(),b.checkpoint())
})

test('a queue diverts a whole automatic company but only meters a manually assigned one',()=>{
  const side={gold:0,eco:0,points:0,slots:0}
  for(const lane of [-1,0]){
    const b=new Battle({map:'bridges',metresPerCell:2,sides:[side,side]},67)
    const c=b.deploy('talon',0,20,12,10,lane)!
    assert.equal(c.road,0)
    for(let i=0;i<72;i++)b.spawn('talon',0,29+i%7,8+i%9,0)
    b.step()
    assert.equal(c.detour,lane<0)
    assert.equal(c.road,lane<0?1:0)
    assert.ok(c.members.every(i=>b.formationOf(i)?.road===c.road))
    if(lane<0)assert.equal(c.turnY,b.field.bridges[1].at[1])
    else assert.ok(c.pace>0 && c.pace<1)
  }
})

test('the mass opening fits every map and its mirror after the initial separation step',()=>{
  for(const {id:map} of MAPS)for(const mirror of [false,true]){
    const s=new Sortie({free:{mass:true,map,side:0,band:'medium',mirror,twist:'none'},seed:2027})
    const b=s.battle
    assert.deepEqual(b.sides.map(side=>side.count),[510,510])
    s.advance()
    for(let i=0;i<b.top;i++){
      assert.ok(b.passable(b.side[i],b.x[i],b.y[i]),map+' mirror='+mirror+' unit '+i)
    }
  }
})

test('all 3,000 soldiers deploy on distinct legal squares, with no phantom reserves',()=>{
  for(const {id:map} of MAPS)for(const mirror of [false,true]){
    const {battle:b}=new Sortie({free:{mass:3000,map,side:0,band:'medium',mirror,twist:'none'},seed:3031})
    assert.deepEqual(b.sides.map(s=>s.count),[1500,1500])
    const ground=new Set<string>(), ranks=new Set<number>()
    for(let i=0;i<b.top;i++){
      assert.ok(b.alive[i] && b.passable(b.side[i],b.x[i],b.y[i]),map+' #'+i)
      ground.add(b.x[i]+','+b.y[i])
      ranks.add(b.formationOf(i)!.echelon!)
    }
    assert.equal(ground.size,3000)
    assert.equal(ranks.size,15)
  }
})

test('long sea bridges carry successive echelons, archers exchange roles and cavalry engage the rear',()=>{
  const game=new Sortie({free:{mass:3000,map:'isles',side:0,band:'medium',mirror:false,twist:'none'},seed:3031})
  const b=game.battle
  game.issue(['pilot'])
  const deployed=new Set<number>(), byTime=new Set<number>(), covering=new Set<number>()
  const swept=new Set<number>(), rear=new Set<number>()
  let exchanged=false, reserves=0, stepping=0, called=0, shifted=0
  for(let t=0;t<810;t++){
    game.advance()
    game.clearEffects()
    for(let i=0;i<b.top;i++){
      const c=b.formationOf(i)
      if(!b.alive[i]||!c)continue
      if(c.waiting){
        if(t===150){
          reserves++
          if(Math.abs(b.x[i]-b.px[i])>.02)stepping++
        }
        continue
      }
      if(c.echelon!==undefined && !deployed.has(c.id)){
        deployed.add(c.id)
        if(c.calledAt && c.calledAt<c.release!)called++
        if(c.call==='wing')shifted++
        byTime.add(Math.floor(t/15))
      }
      if(c.drill==='volley'){
        if(c.cover && b.fighting[i])covering.add(c.id)
        if(c.bound && covering.has(c.id) && Math.abs(b.x[i]-b.px[i])>.02)exchanged=true
      }
      if(c.drill!=='wedge'||rear.has(c.id))continue
      if(c.maneuver===2)swept.add(c.id)
      if(!b.fighting[i]||!swept.has(c.id))continue
      for(let j=0;j<b.top;j++)if(b.alive[j] && b.side[i]!==b.side[j] &&
        UNITS[b.type[j]].range>3 && b.hp[j]<b.max[j] &&
        (b.x[i]-b.x[j])**2+(b.y[i]-b.y[j])**2<2.9)rear.add(c.id)
    }
  }
  assert.ok(reserves>500 && reserves<2200 && byTime.size>=10)
  assert.ok(stepping>100 && called>=5 && shifted>0,JSON.stringify({stepping,called,shifted}))
  assert.ok(covering.size>=2 && exchanged)
  assert.ok(rear.size>0)
})

test('mass battles send real companies through every rift crossing',()=>{
  const s=new Sortie({free:{mass:true,map:'lava',side:0,band:'medium',mirror:false,twist:'none'},seed:2027})
  const b=s.battle
  assert.deepEqual(b.sides.map(side=>side.count),[510,510])
  assert.equal(s.issue(['pilot']),null)
  const decks=new Set<number>()
  let detour=false,rally=false,again=false
  for(let t=0;t<270;t++){
    s.advance()
    s.clearEffects()
    if(t%5)continue
    for(let i=0;i<b.top;i++)if(b.alive[i] && UNITS[b.type[i]].armor!=='air'){
      if(b.formationOf(i)?.detour)detour=true
      if(b.regroup[i])rally=true
      if(b.charges[i]>1)again=true
      for(const [d,p] of b.field.bridges.entries()){
        if(Math.abs(b.x[i]-p.at[0])<1 && Math.abs(b.y[i]-p.at[1])<p.width/2)decks.add(d)
      }
    }
  }
  assert.equal(decks.size,3)
  assert.ok(detour && rally && again)
})

test('ranged files loose together and infantry leave room for each rank',()=>{
  const b=plain()
  const archers=b.deploy('galer',0,31,23,6,0)!
  b.deploy('warden',1,37,23,10,0)
  b.drawing=true
  for(let t=0;t<12;t++)b.step()
  const phases=archers.members.map(i=>b.archeryPhase(i))
  assert.ok(Math.max(...phases)-Math.min(...phases)<.25)
  assert.ok(b.fx.filter(e=>e.k==='shot').length>=5)
  const m=plain(), line=m.deploy('talon',0,24,23,10,0)!
  for(let t=0;t<25;t++)m.step()
  for(const i of line.members){
    assert.ok(m.x[i]>24)
    assert.equal(m.formationOf(i)?.road,0)
    assert.ok(Math.abs(m.y[i]-line.y-m.file[i])<.35)
    assert.ok(Math.abs(m.x[i]-line.x+m.depth[i])<.55)
  }
})

test('the first half minute of reinforcements stays spaced and respects a manually assigned lane',()=>{
  const s=new Sortie({n:1}), b=s.battle
  s.issue(['build',0,'talons'])
  s.issue(['build',1,'galers'])
  s.issue(['lane',b.slots[0][0].struct!.id,1])
  let near=0, samples=0, ordered=0
  for(let t=1;t<=450;t++){
    s.advance()
    s.clearEffects()
    if(t%15)continue
    const ground=[]
    for(let i=0;i<b.top;i++)if(b.alive[i] && UNITS[b.type[i]].armor!=='air'){
      ground.push(i)
      const c=b.formationOf(i)
      if(c && c.id>14 && c.side===0 && UNITS[b.type[i]].id==='talon'){
        assert.equal(c.road,1)
        ordered++
      }
    }
    for(const i of ground){
      samples++
      if(ground.some(j=>i!==j && (b.x[i]-b.x[j])**2+(b.y[i]-b.y[j])**2<.36))near++
    }
  }
  assert.ok(ordered>0 && samples>2500)
  assert.ok(near/samples<.09,'crowded fraction '+near/samples)
})

test('paired hosts have equal purses, command cadence and opening rewards, while existing tapes keep their rules',()=>{
  for(const side of [0,1] as const){
    const mission={free:{mass:3000,map:'isles',side,band:'medium',mirror:false,twist:'none'},seed:3031} as const
    const game=new Sortie(mission),b=game.battle
    assert.equal(b.sides[0].gold,b.sides[1].gold)
    assert.equal(b.sides[0].eco,b.sides[1].eco)
    assert.equal(game.spec.wit,1)
    assert.equal(game.enemy.general?.style,game.aide.general?.style)
    const prize=[0,0]
    for(let i=0;i<b.top;i++)prize[b.side[i]]+=b.formationOf(i)!.prize!
    for(const total of prize)assert.ok(Math.abs(total-750)<.001)
    const tape=game.orders()
    assert.equal(tape.fieldReserves,true)
    assert.equal(tape.rightOfWay,true)
    assert.equal(tape.jointAdvance,true)
    const beforeColumns=new Sortie(mission,{...tape,jointAdvance:undefined})
    assert.equal(beforeColumns.orders().jointAdvance,undefined)
    assert.equal(beforeColumns.orders().rightOfWay,true)
    const roster=(battle:Battle)=>Array.from(battle.type.slice(0,battle.top)).sort()
    assert.deepEqual(roster(b),roster(beforeColumns.battle))
    assert.equal(new Sortie(mission,tape).battle.config.rightOfWay,true)
    const unmanaged=new Sortie(mission,{...tape,rightOfWay:undefined})
    assert.equal(unmanaged.orders().rightOfWay,undefined)
    assert.equal(unmanaged.orders().fieldReserves,true)
    const previous=new Sortie(mission,{version:3,march:true,mission,tick:0,commands:[]})
    assert.equal(previous.battle.sides[1-side].gold,300)
    assert.equal(previous.battle.formationOf(0)!.prize,undefined)
    assert.equal(previous.orders().fieldReserves,false)
    assert.equal(new Sortie(mission,previous.orders()).spec.wit,.6)
  }
})

test('a gap calls the nearest available reserve to the weak road and a loaded opening meters it',()=>{
  const simulate=(threat:boolean,full:boolean,manual=false)=>{
    const setup={gold:0,eco:0,points:0,slots:0}
    const b=new Battle({map:'isles',sides:[setup,setup]},123)
    const c=b.deploy('talon',0,13,21,5,0)!
    c.automatic=!manual;c.waiting=true;c.echelon=10;c.release=88
    const enemies=threat?b.deploy('warden',1,42,33,36,1)!:null
    const teams=Array(b.top).fill(null),lanes=new Uint8Array(b.top),stages=new Uint8Array(b.top)
    for(const i of c.members)teams[i]=c
    for(const i of enemies?.members??[]){teams[i]=enemies;lanes[i]=1}
    b.ticks=37
    mobilize(b,[{x:42,y:33,half:9,width:5,gate:false,inside:[full?120:0,0],routes:[-1,0],load:[0,0],bookings:[0,0]}],teams,lanes,stages)
    return {c,lanes}
  }
  assert.ok(simulate(false,false).c.waiting)
  assert.ok(simulate(true,true).c.waiting)
  assert.equal(simulate(true,false,true).c.road,0)
  const {c,lanes}=simulate(true,false)
  assert.equal(c.call,'wing')
  assert.equal(c.waiting,false)
  for(const i of c.members)assert.equal(lanes[i],1)
})

test('the returning file uses the outer shoulder while reinforcements clear the bridge or the gate',()=>{
  const setup={gold:0,eco:0,points:0,slots:0}
  for(const [side,x,y] of [[0,42,13],[1,42,13],[1,59,13],[0,42,33],[1,59,33]] as const){
    const b=new Battle({map:'isles',sides:[setup,setup],rightOfWay:true},11)
    const dir=side?-1:1, outside=y===13?-1:1, road=y===13?0:1
    const riders=b.deploy(side?'boar':'wolf',side,x+1.3*dir,y,1,road,3)!
    const line=b.deploy(side?'warden':'talon',side,x-dir,y,1,road)!
    b.ticks=27
    riders.firstHit=1
    riders.maneuver=3
    const [i]=riders.members,[j]=line.members
    b.step()
    assert.equal(riders.maneuver,4)
    assert.equal(riders.shoulder,outside)
    assert.ok(b.passable(side,riders.rallyX,riders.rallyY))
    const restored=Battle.resume(b.checkpoint())
    let madeRoom=false, passed=false
    for(let k=0;k<16;k++){
      b.step()
      restored.step()
      madeRoom ||= !!line.passing
      if((b.x[j]-b.x[i])*dir>0 && (b.y[i]-b.y[j])*outside>.8)passed=true
      for(const n of [i,j])assert.ok(b.passable(side,b.x[n],b.y[n]))
    }
    assert.ok(madeRoom && passed)
    assert.equal(line.road,road)
    assert.deepEqual(restored.checkpoint(),b.checkpoint())
  }
})

test('an active withdrawal diverts an uncommitted column and clears without leaving a permanent road penalty',()=>{
  const setup={gold:0,eco:0,points:0,slots:0}
  const b=new Battle({map:'isles',sides:[setup,setup],rightOfWay:true},71)
  const list=stations(b.field)
  const troop=b.deploy('wolf',0,42,13,5,0,3)!
  const relief=b.deploy('talon',0,19,20,6,0)!
  troop.maneuver=4
  countQueues(list,b)
  assert.equal(list[0].returning?.[0],5)
  assert.equal(list[0].returning?.[1],0)
  assert.equal(list[1].returning?.[0],0)
  list[0].load[0]=34
  assert.equal(orders(list,relief,b,false),undefined)
  relief.automatic=true
  assert.equal(orders(list,relief,b,true),undefined)
  assert.equal(relief.road,0)
  assert.equal(orders(list,relief,b,false),0)
  assert.ok(relief.diverted)
  assert.equal(relief.road,1)
  troop.maneuver=5
  countQueues(list,b)
  assert.equal(list[0].returning?.[0],0)
})

test('the last rank clears the gate before the company slows to cover a busy bridge',()=>{
  const setup={gold:0,eco:0,points:0,slots:0}
  const battle=new Battle({map:'bridges',sides:[setup,setup],rightOfWay:true},13)
  const list=stations(battle.field)
  const file=battle.deploy('gunner',1,54.5,13,10,0)!
  file.parity=0
  file.pace=.58
  list[0].inside[1]=90
  bound(file,battle,list)
  assert.ok(!file.cover && file.pace>.8)
  file.x=51.2
  bound(file,battle,list)
  assert.ok(file.cover && file.pace<.5)
  battle.ticks=21
  bound(file,battle,list)
  assert.ok(file.bound && !file.cover)
})

test('a full crossing offers its reserves to another live front, without overriding manual orders',()=>{
  const simulate=(jointAdvance:boolean,automatic:boolean)=>{
    const setup={gold:0,eco:0,points:0,slots:0}
    const b=new Battle({map:'bridges',sides:[setup,setup],jointAdvance},57)
    const c=b.deploy('talon',0,16,12,5,0)!
    c.automatic=automatic;c.waiting=true;c.echelon=9;c.release=78
    const north=b.deploy('warden',1,46,12,56,0)!
    const south=b.deploy('warden',1,46,34,10,1)!
    const teams=Array(b.top).fill(null),lanes=new Uint8Array(b.top),stages=new Uint8Array(b.top)
    for(const team of [c,north,south])for(const i of team.members){teams[i]=team;lanes[i]=team.road}
    b.ticks=37
    const list=stations(b.field)
    list.find(p=>!p.gate && p.routes[0]>=0)!.inside[0]=65
    mobilize(b,list,teams,lanes,stages)
    return c
  }
  assert.ok(simulate(false,true).waiting)
  assert.ok(simulate(true,false).waiting)
  const c=simulate(true,true)
  assert.equal(c.road,1)
  assert.equal(c.waiting,false)
  assert.equal(c.call,'wing')
})

test('blue camps share a breach, cover a second road and preserve a manually selected third road',()=>{
  const game=new Sortie({free:{map:'lava',side:0,mass:3000,band:'medium',mirror:false,twist:'none'},seed:157})
  const b=game.battle
  b.sides[0].gold=5000
  b.sides[0].core.level=2
  const camps=['talons','galers','rams','wolves','talons','galers'].map((id,i)=>{
    assert.equal(b.build(0,i,id),null)
    return b.slots[0][i].struct!
  })
  assert.equal(game.issue(['lane',camps[5].id,2]),null)
  assignColumns(b,camps,1)
  assert.equal(camps[2].lane,1)
  assert.equal(camps[2].duty,'breach')
  for(const id of ['talons','galers'])assert.ok(camps.some(c=>c.def?.id===id && c.duty==='breach' && c.lane===1))
  assert.equal(camps[3].duty,'wing')
  assert.notEqual(camps[3].lane,1)
  assert.ok(camps.some(c=>c.duty==='screen' && c.lane!==1))
  assert.equal(camps[5].lane,2)
  assert.equal(camps[5].duty,undefined)
  assert.equal(game.issue(['lane',camps[5].id,-1]),null)
  assignColumns(b,camps,0)
  assert.ok(camps[5].duty)
  const copy=Battle.resume(b.checkpoint())
  assert.equal(copy.structById(camps[2].id)?.duty,'breach')
})

test('a real foothold takes priority over the densest enemy column on both orientations',()=>{
  const setup={gold:0,eco:0,points:0,slots:0}
  for(const mirror of [false,true]){
    const b=new Battle({map:'bridges',mirror,sides:[setup,setup]},91)
    const [first,second]=b.field.lanes
    b.deploy('warden',1,46,first.way[0][1],25,0)
    b.deploy('talon',0,45,second.way[0][1],10,1)
    assert.equal(attackRoad(b),1)
  }
})

test('reinforcements keep moving forward while giving a returning rider the outside file',()=>{
  function pass(jointAdvance:boolean,side:0|1){
    const setup={gold:0,eco:0,points:0,slots:0}
    const b=new Battle({map:'isles',sides:[setup,setup],rightOfWay:true,jointAdvance},11)
    const dir=side?-1:1
    const riders=b.deploy(side?'boar':'wolf',side,42+1.3*dir,13,1,0,3)!
    const line=b.deploy(side?'warden':'talon',side,42-dir,13,1,0)!
    b.ticks=27
    riders.firstHit=1
    riders.maneuver=3
    const [j]=line.members
    let distance=0
    for(let k=0;k<14;k++){
      b.step()
      if(line.passing)distance+=(b.x[j]-b.px[j])*dir
      assert.ok(b.passable(side,b.x[j],b.y[j]))
    }
    return distance
  }
  for(const side of [0,1] as const)assert.ok(pass(true,side)>pass(false,side))
})

test('two trains take distinct gates even when two spans converge, and a siege camp keeps its orders',()=>{
  const game=new Sortie({free:{map:'lava',side:0,mass:3000,band:'medium',mirror:true,twist:'none'},seed:11})
  const b=game.battle
  b.sides[0].gold=5000
  b.sides[0].core.level=2
  const camps=['talons','galers','rams','wolves','rams'].map((id,i)=>{
    assert.equal(b.build(0,i,id),null)
    return b.slots[0][i].struct!
  })
  const [,,,wolves,second]=camps
  // The mirrored map numbers the isolated span first, not last.
  const exit=(n:number)=>b.field.lanes[n].way.at(-1)
  for(const n of [0,1,2]){
    assignColumns(b,camps,n)
    assert.notDeepEqual(exit(second.lane),exit(n))
  }
  b.time=165
  assert.equal(game.issue(['besiege',wolves.id,0]),null)
  assignColumns(b,camps,1)
  assert.equal(wolves.duty,'breach')
  assert.equal(wolves.lane,0)
  assert.equal(camps[2].lane,0)
  assert.notDeepEqual(exit(second.lane),exit(0))
  assert.equal(game.issue(['lane',wolves.id,1]),null)
  assignColumns(b,camps,2)
  assert.equal(wolves.lane,1)
  assert.equal(wolves.duty,undefined)
})

test('defending camps keep their manual roads when the aide completes a muster',()=>{
  const game=new Sortie({free:{map:'lava',side:1,mass:3000,band:'medium',mirror:false,twist:'none'},seed:17})
  const b=game.battle
  b.sides[1].gold=5000
  b.sides[1].core.level=2
  const camps=['wardens','gunners','boars'].map((id,i)=>{
    assert.equal(b.build(1,i,id),null)
    const camp=b.slots[1][i].struct!
    assert.equal(game.issue(['lane',camp.id,i]),null)
    return camp
  })
  b.time=25
  b.sides[1].stats.lost=40
  game.aide.update()
  assert.ok(game.aide.state().muster)
  b.time=41
  game.aide.update()
  assert.equal(game.aide.state().transitions,1)
  assert.deepEqual(camps.map(c=>c.lane),[0,1,2])
})

test('scouts follow the fork beyond a common outer gate',()=>{
  const setup={gold:0,eco:0,points:0,slots:0}
  for(const mirror of [false,true]){
    const b=new Battle({map:'double',mirror,sides:[setup,setup]},23)
    b.deploy('talon',0,57,b.field.lanes[1].way[1][1],10,1)
    assert.equal(attackRoad(b),1)
  }
})

test('paired fronts use the recorded movement rules when reopening a joint advance',()=>{
  const game=new Sortie({free:{map:'lava',side:1,mass:3000,band:'medium',mirror:true,twist:'none'},seed:33703})
  const tape=game.orders()
  assert.equal(tape.pairedFronts,true)
  assert.equal(new Sortie(tape.mission,tape).battle.config.pairedFronts,true)
  delete tape.pairedFronts
  const before=new Sortie(tape.mission,tape)
  assert.equal(before.battle.config.jointAdvance,true)
  assert.equal(before.battle.config.pairedFronts,undefined)
})

test('a narrow deck takes three infantry files or two riders and releases the formation on exit',()=>{
  for(const drill of ['line','volley','wedge'] as const){
    const slots=Array.from({length:10},(_,k)=>bridgeStation(drill,k,10))
    assert.equal(slots.filter(s=>s.depth===0).length,drill==='wedge'?2:3)
    for(const [i,a] of slots.entries()){
      assert.ok(Math.abs(a.file)<=1.03)
      for(const b of slots.slice(i+1))assert.ok(Math.hypot(a.file-b.file,a.depth-b.depth)>=1)
    }
  }
  const setup={gold:0,eco:0,points:0,slots:0}
  for(const side of [0,1] as const){
    const b=new Battle({map:'lava',pairedFronts:true,sides:[setup,setup]},63)
    const c=b.deploy(side?'warden':'talon',side,side?46:34,23,7,1)!
    b.step()
    assert.equal(c.fold,1)
    const copy=Battle.resume(b.checkpoint())
    for(let i=0;i<180 && c.fold;i++){b.step();copy.step()}
    assert.equal(c.fold,0)
    assert.ok(side?c.x<33:c.x>47)
    for(const i of c.members)assert.deepEqual([copy.x[i],copy.y[i]],[b.x[i],b.y[i]])
  }
})

test('a red column picks the physical span after a shared gate and books its exit on a detour',()=>{
  const setup={gold:0,eco:0,points:0,slots:0}
  for(const mirror of [false,true]){
    const b=new Battle({map:'lava',mirror,pairedFronts:true,sides:[setup,setup]},81)
    const fresh=()=>new Battle({map:'lava',mirror,pairedFronts:true,sides:[setup,setup]},81)
    const advance=(lane:number)=>{
      const single=fresh()
      const i=single.spawn('gunner',1,72,mirror?25:21,lane)
      for(let tick=0;tick<145;tick++)single.step()
      return [single.x[i],single.y[i]]
    }
    assert.deepEqual(advance(-1),advance(1))
    assert.notDeepEqual(advance(-1),advance(mirror?2:0))
    const c=b.deploy('gunner',1,67,mirror?25:21,6)!
    assert.equal(c.road,1)
    const list=stations(b.field)
    const single=mirror?0:2,far=2-single
    const group=b.deploy('warden',1,71,mirror?15:31,6)!
    assert.equal(group.road,single)
    const gate=list.find(p=>p.gate && p.routes[single]>=0)!
    gate.load[1]=160
    list.find(p=>!p.gate && p.routes[far]>=0)!.load[1]=120
    assert.equal(orders(list,group,b,false),0)
    assert.equal(group.road,1)
    assert.equal(list.find(p=>!p.gate && p.routes[1]>=0)!.bookings[1],group.members.length)
  }
})

test('defenders reinforce the ram crossing, send riders around it and respect manually assigned camps',()=>{
  for(const mirror of [false,true]){
    const setup={gold:5000,eco:0,points:0,slots:8}
    const b=new Battle({map:'lava',mirror,pairedFronts:true,sides:[setup,setup]},31)
    b.sides[1].core.level=2
    const camps=['wardens','gunners','boars','bombers','wardens'].map((id,i)=>{
      assert.equal(b.build(1,i,id),null)
      return b.slots[1][i].struct!
    })
    const fixed=camps[4]
    fixed.fixedRoad=true
    fixed.lane=0
    const lanes=b.field.lanes
    b.deploy('ram',0,47,lanes[2].way[0][1],4,2)
    b.deploy('galer',0,28,lanes[1].way[0][1],8,1)
    const front=defenceRoad(b)
    assert.equal(front,2)
    defendColumns(b,camps,front)
    assert.deepEqual(camps.map(c=>c.lane),[2,2,1,0,0])
    assert.deepEqual(camps.map(c=>c.duty),['screen','screen','wing','wing',undefined])
  }
})

test('three cavalry camps hold the centre and send separate flanking companies',()=>{
  const setup={gold:5000,eco:0,points:0,slots:8}
  const b=new Battle({map:'lava',pairedFronts:true,sides:[setup,setup]},22)
  b.sides[1].core.level=2
  const camps=[0,1,2].map(i=>{
    assert.equal(b.build(1,i,'boars'),null)
    return b.slots[1][i].struct!
  })
  defendColumns(b,camps,1)
  assert.equal(camps[0].lane,1)
  assert.deepEqual(new Set(camps.map(s=>s.lane)),new Set([0,1,2]))
})

test('forward riders take the wide approaches, with the same roster and mirrored deployment',()=>{
  const setup={map:'bridges',side:0,mass:3000,band:'medium',twist:'none'} as const
  const run=(mirror:boolean)=>new Sortie({free:{...setup,mirror},seed:40213})
  const game=run(false),reflected=run(true),tape=game.orders()
  assert.equal(tape.pursuit,true)
  assert.equal(new Sortie(tape.mission,tape).battle.config.pursuit,true)
  delete tape.pursuit
  const old=new Sortie(tape.mission,tape).battle
  assert.equal(old.config.pairedFronts,true)
  assert.equal(old.config.pursuit,undefined)
  const roster=(b:Battle)=>Array.from(b.type.slice(0,b.top)).sort((a,b)=>a-b)
  assert.deepEqual(roster(game.battle),roster(old))
  for(const [n,army] of [game,reflected].entries()){
    const b=army.battle
    for(const span of b.field.bridges){
      const riders=Array.from({length:b.top},(_,i)=>i).filter(i=>{
        const c=b.formationOf(i)
        return !b.side[i] && c?.drill==='wedge' && c.echelon===0 && Math.abs(c.y-span.at[1])<1
      })
      assert.equal(riders.length,10)
      const support=Array.from({length:b.top},(_,i)=>i).filter(i=>{
        const c=b.formationOf(i)
        return !b.side[i] && c?.echelon===1 && Math.abs(c.y-span.at[1])<1
      })
      assert.equal(support.length,10)
      assert.ok(support.every(i=>UNITS[b.type[i]].id==='galer'))
      const unit=riders[0],file=b.formationOf(unit)!,original=game.battle.formationOf(unit)!
      assert.equal(file.release,original.release)
      for(const i of riders){
        assert.ok(Math.abs(b.x[i]-game.battle.x[i])<.01)
        const expected=n?H-game.battle.y[i]:game.battle.y[i]
        assert.ok(Math.abs(b.y[i]-expected)<.01)
        assert.equal(b.file[i],(n?-1:1)*game.battle.file[i])
      }
      assert.equal(file.road,n?1-original.road:original.road)
    }
  }
})

test('a new breach triggers immediate orders through the gap and a separate flanking route',()=>{
  for(const mirror of [false,true]){
    const game=new Sortie({free:{map:'lava',side:0,mass:3000,band:'medium',mirror,twist:'none'},seed:42})
    const b=game.battle
    b.sides[0].gold=5000
    b.sides[0].core.level=2
    const camps=['talons','galers','rams','wolves','talons','galers'].map((id,i)=>{
      assert.equal(b.build(0,i,id),null)
      return b.slots[0][i].struct!
    })
    const direct=mirror?2:0,opposite=2-direct
    assert.equal(game.issue(['lane',camps[5].id,opposite]),null)
    const gate=b.structs.find(s=>s.kind==='gate' && Math.abs(s.y-b.field.lanes[direct].way[1][1])<.01)!
    game.aide.restore({...game.aide.state(),wake:0,columnsAt:16})
    gate.alive=false
    game.aide.update()
    assert.equal(game.aide.state().breaches,1)
    assert.ok(game.aide.state().columnsAt!<=7)
    assignColumns(b,camps,direct)
    assert.ok(camps.some(c=>c.def?.unit==='talon' && c.lane===direct && c.duty==='relief'))
    assert.equal(camps[1].lane,direct)
    assert.equal(camps[2].lane,direct)
    assert.equal(camps[3].lane,1)
    assert.equal(camps[3].duty,'wing')
    assert.equal(camps[5].lane,opposite)
    assert.equal(camps[5].duty,undefined)
    const state=game.aide.state()
    game.aide.restore(state)
    assert.deepEqual(game.aide.state(),state)
  }
})

test('an exposed ram calls a nearby escort, keeps the deck clear and drops stale unit slots',()=>{
  const side={gold:0,eco:0,points:0,slots:0}
  for(const x of [40,50]){
    const b=new Battle({map:'lava',pursuit:true,sides:[side,side]},42)
    const ram=b.deploy('ram',0,x,23,1,1)!
    const guard=b.deploy('talon',0,x-3,23,3,1)!
    const assigned=b.deploy('talon',0,x-4,23,2,1)!
    ram.duty='breach'
    guard.duty='relief'
    b.step()
    assert.equal(guard.escort?.ram,ram.members[0])
    assert.equal(assigned.escort,undefined)
    assert.equal(ram.easing,x===50)
    const save=Battle.resume(b.checkpoint())
    const j=ram.members[0],i=guard.members[0]
    for(let k=0;k<16;k++){b.step();save.step()}
    assert.deepEqual([b.x[j],b.x[i],b.y[i]],[save.x[j],save.x[i],save.y[i]])
    b.hp[j]=0
    b.step()
    const next=b.spawn('talon',0,27,23)
    assert.equal(next,j)
    b.step()
    assert.equal(guard.escort,undefined)
  }
})
