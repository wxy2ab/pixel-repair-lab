// node --import tsx scripts/verify-flying-dragon-host.mjs
// The opening is the same 3,000-unit host available in free battles.
import { Sortie } from '../src/web/minigames/flying-dragon-legion/sortie.ts'
import { UNITS } from '../src/web/minigames/flying-dragon-legion/content.ts'
import { W,H } from '../src/web/minigames/flying-dragon-legion/maps.ts'
import { mkdir,writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const [output,seconds]=process.argv.slice(2).filter(s=>!s.startsWith('--'))
const mirrorFlag=process.argv.includes('--mirror')
const pairs=process.argv.includes('--pairs')
const old=process.argv.includes('--previous')
const comparison=process.argv.includes('--unmanaged')
const pursuit=process.argv.includes('--pursuit')
const fronts=pursuit || process.argv.includes('--fronts')
const previousPursuit=process.argv.includes('--before-pursuit')
const combined=fronts || process.argv.includes('--siege')
const previousFronts=process.argv.includes('--before-fronts')
const prior=process.argv.includes('--prior')
const routes=combined||process.argv.includes('--routes')||process.argv.includes('--valley')
// Use identical seeds and orientations across maps. Reserve the last two seeds for validation.
// --fronts --mirror repeats each pair with the opposite north/south orientation.
// For each new seed run both maps, both orientations and both command roles.
const seeds=pursuit ? [40213,42841,45131,47963,50627,53819].flatMap(seed=>['bridges','lava'].flatMap(map=>[false,true].map(flip=>[map,seed,flip])))
  : fronts ? [[27641,false],[29327,true],[31469,true],[33703,false],[35831,true],[37951,false]]
    .flatMap(([seed,flip])=>['bridges','lava'].map(map=>[map,seed,mirrorFlag?!flip:flip]))
  : combined && process.argv.includes('--extra') ? [['bridges',21179,true],['lava',22751,false],['bridges',24317,false],['lava',25913,true]]
  : combined?[["bridges",14033,false],["lava",15137,false],["bridges",16651,true],["lava",17581,true],["bridges",18211,false],["lava",19309,false]]
  : process.argv.includes('--valley')? [['bridges',11213,false],['bridges',12739,true]]
  : [['isles',6143,false],['isles',7291,true],['bridges',8647,false],['lava',9781,false]]
const subset=process.argv.find(s=>s.startsWith('--set='))?.slice(6).split(',').map(Number)
const slot=Number(process.argv.find(s=>s.startsWith('--slot='))?.slice(7)??-1)
const limit=Number(seconds??930)
if(!Number.isFinite(limit)||limit<=0)throw Error('Expected a positive duration in seconds')
const area=()=>({samples:0,close:0,queued:0,peak:0})
function run(map,seed,side=0,mirrored=mirrorFlag) {
  const mission={free:{mass:3000,map,side,band:'medium',mirror:mirrored,twist:'none'},seed}
  // --previous predates field reserves. --unmanaged replays the first field reserve rules.
  const game=new Sortie(mission,old||comparison||prior||previousFronts||previousPursuit?{version:3,march:true,pairedFronts:previousPursuit,jointAdvance:previousFronts||previousPursuit,rightOfWay:prior||previousFronts||previousPursuit,fieldReserves:!old,tick:0,mission,commands:[]}:undefined)
  const orders={relief:0,advance:0,wing:0},wait=[],line=[],timing=[]
  let last=0
  const b=game.battle
  game.issue(['pilot'])
  const bridge=area(), gate=area(), all=area()
  const lanes=b.field.lanes.map(()=>[0,0])
  const crossings=new Set(),teams=new Map(), switched=new Set(), repeats=new Set(), assemblies=new Set()
  const gates=b.field.walls.filter(g=>g.kind==='gate')
  const cells=Array.from({length:W*H},()=>[])
  const wing=new Set(), rear=new Set(), sweeps=new Set(), holding=new Set(), covering=new Set()
  const waves=new Set(),advanced=new Set()
  let slams=0,peak=0,atStart=b.top,slowest=0
  const stopped=new Map()
  const traffic={ridingBack:0,meeting:0,slowReturn:0,yielding:0,rerouted:0,clearance:0}
  const avoiding=new Set(),rerouted=new Set()
  const roads=b.field.lanes
  const push={mid60:[0,0],split:[0,0],sieges:[0,0],spotted:[0,0],breach:null,ram:0,escorted:0,blueFiles:roads.map(()=>0)}
  // Match the north-to-south lanes even when the map is mirrored.
  const spans=fronts?[...b.field.bridges].sort((a,b)=>a.at[1]-b.at[1]):b.field.bridges
  const decks=spans.map(p=>({...area(),y:p.at[1],mid:[0,0],waiting:[0,0]}))
  const sorties=[new Set(),new Set()]
  const periods=[0,0],split=[0,0]
  const attacked=new Set(),observed=new Set(),cover=new Set()
  const frames=[]
  const follow={first:spans.map(()=>[null,null]),mid15:[0,0],ram:0,escorted:0,seconds:0,arrivals:0,waves:[0,0,0,0,0,0],roads:roads.map(()=>0),vehicles:0,screen:0}
  const inbound=new Set(),through=new Set(),rams=new Set()
  function observe(){
    const sec=b.ticks/15
    if(!push.breach && b.structs.filter(s=>s.alive && s.wall?.kind==='gate').length<gates.length)push.breach=sec
    const elapsed=push.breach===null?-1:sec-push.breach
    const relief=pursuit && elapsed>=0 && elapsed<60
    if(relief)follow.seconds++
    const counts=[roads.map(()=>0),roads.map(()=>0)]
    for(let i=0;i<b.top;i++){
      if(!b.alive[i]||UNITS[b.type[i]].armor==='air')continue
      const team=b.side[i],x=b.x[i],y=b.y[i]
      if(x>29&&x<54){
        let near=0
        for(let n=1;n<roads.length;n++)if(Math.abs(y-roads[n].way[0][1])<Math.abs(y-roads[near].way[0][1]))near=n
        counts[team][near]++
      }
      if(relief && !team){
        const key=b.gen[i]*4096+i
        // Count a new arrival only after seeing the same soldier upstream since the breach.
        if(x<44)inbound.add(key)
        if(x>=50 && inbound.has(key) && !through.has(key)){
          through.add(key)
          follow.arrivals++
          follow.waves[Math.floor(elapsed/10)]++
          let road=0
          for(let n=1;n<roads.length;n++)if(Math.abs(y-roads[n].way[0][1])<Math.abs(y-roads[road].way[0][1]))road=n
          follow.roads[road]++
        }
      }
      if(pursuit && !team && UNITS[b.type[i]].id==='ram' && x>=W/2 && x<60){
        const key=b.gen[i]*4096+i,first=x>=50 && !rams.has(key)
        if(first||relief){
          let escort=false
          for(let j=0;j<b.top;j++)if(b.alive[j]&&!b.side[j]&&UNITS[b.type[j]].armor!=='air'&&!UNITS[b.type[j]].siege &&
             Math.abs(y-b.y[j])<3.5 && b.x[j]-x>0 && b.x[j]-x<5){escort=true;break}
          if(first){rams.add(key);follow.ram++;if(escort)follow.escorted++}
          if(relief){follow.vehicles++;if(escort)follow.screen++}
        }
      }
      if(!team && UNITS[b.type[i]].id==='ram' && x>=W/2 && !cover.has(b.gen[i]*4096+i)){
        cover.add(b.gen[i]*4096+i);push.ram++
        for(let j=0;j<b.top;j++)if(b.alive[j]&&!b.side[j]&&UNITS[b.type[j]].armor!=='air'&&!UNITS[b.type[j]].siege &&
          Math.abs(y-b.y[j])<3.5 && b.x[j]-x>0 && b.x[j]-x<5){push.escorted++;break}
      }
    }
    for(const team of [0,1]){
      const order=b.sides[team].siege
      if(order){
        const key=team+'-'+order.starts
        if(!attacked.has(key)){attacked.add(key);push.sieges[team]++}
        if(order.spotted&&!observed.has(key)){observed.add(key);push.spotted[team]++}
      }
      if(sec>=60 && sec<=180){
        const total=counts[team].reduce((a,c)=>a+c,0)
        if(total>=40){
          periods[team]++
          if(Math.max(...counts[team])<=total*.78)split[team]++
        }
      }
      if(sec<=60){
        const total=counts[team].reduce((a,c)=>a+c,0)
        if(total>=40 && Math.max(...counts[team])<=total*.78)push.split[team]++
      }
    }
    if(sec%60===0||sec===30)frames.push([sec,...counts,...b.sides.map(s=>Math.round(s.core.hp/s.core.max*100)),...b.sides.map(s=>s.count), ...[0,1].map(side=>b.structs.filter(s=>s.side===side&&s.kind==='camp').map(s=>s.def.id+':'+s.lane).join(','))])
  }
  while(b.winner===null && b.time<limit) {
    game.advance()
    for(const e of b.fx) if(e.k==='slam')slams++
    game.clearEffects()
    peak=Math.max(peak,b.sides[0].count+b.sides[1].count)
    let pending=0
    for(let i=0;i<b.top;i++)if(b.alive[i]){
      const c=b.formationOf(i)
      if(!c)continue
      if(c.waiting){holding.add(c.id);pending++}
      if(c.echelon!==undefined && !c.waiting && !advanced.has(c.id)){
        advanced.add(c.id)
        if(c.call)orders[c.call]++
        last=+b.time.toFixed(2)
        for(const j of c.members)if(b.formationOf(j)===c)timing.push(last)
        waves.add(Math.floor(b.ticks/15))
      }
      if(b.ticks<=900){
        if(c.diverted)rerouted.add(c.id)
        if(c.passing)avoiding.add(c.id)
      }
      if(c.cover && b.fighting[i])covering.add(c.id)
      if(c.drill!=='wedge')continue
      if(c.maneuver===1||c.maneuver===2)wing.add(c.id)
      if(c.maneuver===2){sweeps.add(c.id);sorties[b.side[i]].add(c.id)}
      const target=b.target[i]
      if(sweeps.has(c.id)&&b.fighting[i]&&target>=0&&b.gen[target]===b.tgen[i]&&UNITS[b.type[target]].range>3)rear.add(c.id)
    }
    if(combined && b.ticks%15===0)observe()
    if(b.ticks%150===0&&b.ticks<=900){
      wait.push(pending)
      line.push(b.sides.map(s=>[s.count,Math.round(s.stats.earned)]))
    }
    if(b.ticks%5!==1)continue
    if(b.ticks<=900)for(const cell of cells)cell.length=0
    const live=[]
    for(let i=0;i<b.top;i++)if(b.alive[i] && UNITS[b.type[i]].armor!=='air' && b.flung[i]<=b.time) {
      live.push(i)
      if(b.ticks<=900)cells[Math.floor(b.y[i])*W+Math.floor(b.x[i])].push(i)
    }
    const occupancy=decks.map(()=>0)
    let atBridge=0,atGate=0
    for(const i of live) {
      const x=b.x[i],y=b.y[i],c=b.formationOf(i),key=b.gen[i]*4096+i
      if(c) {
        if(!teams.has(c.id))teams.set(c.id,c.road)
        if(teams.get(c.id)!==c.road)switched.add(c.id)
        if(b.regroup[i])assemblies.add(c.id)
        if(b.charges[i]>1)repeats.add(key)
      }
      const deck=spans.findIndex(p=>Math.abs(x-p.at[0])<=p.length*.5+2 && Math.abs(y-p.at[1])<=p.width*.5+2)
      if(deck>=0 && !crossings.has(key) && Math.abs(x-spans[deck].at[0])<1) {
        if(pursuit){
          follow.first[deck][b.side[i]]??=+b.time.toFixed(2)
          if(b.ticks<=225)follow.mid15[b.side[i]]++
        }
        lanes[deck][b.side[i]]++
        crossings.add(key)
        if(b.ticks<=900){decks[deck].mid[b.side[i]]++;traffic.clearance++;push.mid60[b.side[i]]++}
        if(!b.side[i])push.blueFiles[deck]++
      }
      if(b.ticks>900)continue
      const door=gates.some(g=>Math.abs(x-g.x)<=5 && Math.abs(y-g.y)<=6)
      let close=false
      for(let v=Math.max(0,Math.floor(y)-1);v<=Math.min(H-1,Math.floor(y)+1)&&!close;v++)
        for(let u=Math.max(0,Math.floor(x)-1);u<=Math.min(W-1,Math.floor(x)+1)&&!close;u++)
          for(const j of cells[v*W+u])if(i!==j && (x-b.x[j])**2+(y-b.y[j])**2<.36){close=true;break}
      const stuck=!b.fighting[i] && Math.hypot(x-b.px[i],y-b.py[i])*15<.45
      if(deck>=0 && stuck)decks[deck].waiting[b.side[i]]++
      if(deck>=0||door){
        // How often is an actual returning rider squeezed against a friendly
        // file advancing into the same opening? Count samples, not pairs.
        if(b.regroup[i]) {
          traffic.ridingBack++
          if(stuck)traffic.slowReturn++
          let meeting=false
          for(let v=Math.max(0,Math.floor(y)-2);v<=Math.min(H-1,Math.floor(y)+2)&&!meeting;v++)
            for(let u=Math.max(0,Math.floor(x)-2);u<=Math.min(W-1,Math.floor(x)+2)&&!meeting;u++)
              for(const j of cells[v*W+u])if(b.side[j]===b.side[i]&&!b.regroup[j]&&!b.fighting[j]&&
                (b.side[j]?-1:1)*(b.x[j]-b.px[j])>.03 && (x-b.x[j])**2+(y-b.y[j])**2<1.25**2){meeting=true;break}
          if(meeting)traffic.meeting++
        }
        stopped.set(key,stuck?(stopped.get(key)??0)+1:0)
        slowest=Math.max(slowest,stopped.get(key))
      }else stopped.delete(key)
      for(const a of [all,deck>=0?bridge:null,deck>=0?decks[deck]:null,door?gate:null])if(a){
        a.samples++
        if(close)a.close++
        if(stuck)a.queued++
      }
      if(deck>=0){atBridge++;occupancy[deck]++}
      if(door)atGate++
    }
    for(const [i,n] of occupancy.entries())decks[i].peak=Math.max(decks[i].peak,n)
    bridge.peak=Math.max(bridge.peak,atBridge)
    gate.peak=Math.max(gate.peak,atGate)
    all.peak=Math.max(all.peak,live.length)
  }
  for(const a of [all,bridge,gate,...decks])for(const name of ['close','queued'])a[name+'Pct']=+(a[name]*100/(a.samples||1)).toFixed(2)
  traffic.yielding=avoiding.size
  traffic.rerouted=rerouted.size
  const result={map,seed,side,mirrored,traffic,...(pursuit?{follow}:{}),...(fronts?{decks,periods,split,wings:sorties.map(s=>s.size)}:{}),...(combined?{push,frames}:{}),orders,last:timing.length===atStart?last:null,median:timing[Math.floor(atStart/2)]??null,wait,line,atStart,peak,seconds:+b.time.toFixed(2),winner:b.winner,lanes,all,bridge,gate,longestStop:+(slowest/3).toFixed(2),
    flanking:wing.size,sweeps:sweeps.size,rear:rear.size,staged:holding.size,releaseSeconds:waves.size,cover:covering.size,
    slams,switched:switched.size,assemblies:assemblies.size,repeatRiders:repeats.size}
  console.log(JSON.stringify(result))
  return result
}
const report=routes ? seeds.flatMap(([map,seed,flip],i)=>(subset?subset.includes(i):slot<0||i===slot)?[0,1].map(side=>run(map,seed,side,flip)):[])
  : pairs ? ['isles','bridges','lava'].flatMap((map,i)=>[0,1].map(side=>run(map,3031+i,side)))
  : mirrorFlag ? [run('isles',4051),run('isles',4052,1)]
  : ['isles','bridges','lava'].map((map,i)=>run(map,3031+i))
if(output){
  await mkdir(dirname(output),{recursive:true})
  await writeFile(output,JSON.stringify(report,null,2)+'\n')
}
