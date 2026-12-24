// node --import tsx scripts/verify-flying-dragon-maneuvers.mjs
// The opening is the same 1,020-unit host available in free battles.
import { Sortie } from '../src/web/minigames/flying-dragon-legion/sortie.ts'
import { UNITS } from '../src/web/minigames/flying-dragon-legion/content.ts'
import { W,H } from '../src/web/minigames/flying-dragon-legion/maps.ts'
import { mkdir,writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const scenarios=['bridges','lava','isles']
const limit=Number(process.argv[3]??720)
const area=()=>({samples:0,close:0,queued:0,peak:0})
function run(map,seed) {
  const game=new Sortie({free:{mass:true,map,side:0,band:'medium',mirror:false,twist:'none'},seed})
  const b=game.battle
  game.issue(['pilot'])
  const bridge=area(), gate=area(), all=area()
  const lanes=b.field.lanes.map(()=>[0,0])
  const crossings=new Set(),teams=new Map(), switched=new Set(), repeats=new Set(), assemblies=new Set()
  const gates=b.field.walls.filter(g=>g.kind==='gate')
  const cells=Array.from({length:W*H},()=>[])
  let slams=0,peak=0,atStart=b.top,slowest=0
  const stopped=new Map()
  while(b.winner===null && b.time<limit) {
    game.advance()
    for(const e of b.fx) if(e.k==='slam')slams++
    game.clearEffects()
    peak=Math.max(peak,b.sides[0].count+b.sides[1].count)
    if(b.ticks%5!==1)continue
    for(const cell of cells)cell.length=0
    const live=[]
    for(let i=0;i<b.top;i++)if(b.alive[i] && UNITS[b.type[i]].armor!=='air' && b.flung[i]<=b.time) {
      live.push(i)
      cells[Math.floor(b.y[i])*W+Math.floor(b.x[i])].push(i)
    }
    let atBridge=0,atGate=0
    for(const i of live) {
      const x=b.x[i],y=b.y[i],c=b.formationOf(i),key=b.gen[i]*4096+i
      if(c) {
        if(!teams.has(c.id))teams.set(c.id,c.road)
        if(teams.get(c.id)!==c.road)switched.add(c.id)
        if(b.regroup[i])assemblies.add(c.id)
        if(b.charges[i]>1)repeats.add(key)
      }
      const deck=b.field.bridges.findIndex(p=>Math.abs(x-p.at[0])<=p.length*.5+2 && Math.abs(y-p.at[1])<=p.width*.5+2)
      if(deck>=0 && !crossings.has(key) && Math.abs(x-b.field.bridges[deck].at[0])<1) {
        lanes[deck][b.side[i]]++
        crossings.add(key)
      }
      if(b.ticks>450)continue
      const door=gates.some(g=>Math.abs(x-g.x)<=5 && Math.abs(y-g.y)<=6)
      let close=false
      for(let v=Math.max(0,Math.floor(y)-1);v<=Math.min(H-1,Math.floor(y)+1)&&!close;v++)
        for(let u=Math.max(0,Math.floor(x)-1);u<=Math.min(W-1,Math.floor(x)+1)&&!close;u++)
          for(const j of cells[v*W+u])if(i!==j && (x-b.x[j])**2+(y-b.y[j])**2<.36){close=true;break}
      const stuck=!b.fighting[i] && Math.hypot(x-b.px[i],y-b.py[i])*15<.45
      if(deck>=0||door){
        stopped.set(key,stuck?(stopped.get(key)??0)+1:0)
        slowest=Math.max(slowest,stopped.get(key))
      }else stopped.delete(key)
      for(const a of [all,deck>=0?bridge:null,door?gate:null])if(a){
        a.samples++
        if(close)a.close++
        if(stuck)a.queued++
      }
      if(deck>=0)atBridge++
      if(door)atGate++
    }
    bridge.peak=Math.max(bridge.peak,atBridge)
    gate.peak=Math.max(gate.peak,atGate)
    all.peak=Math.max(all.peak,live.length)
  }
  for(const a of [all,bridge,gate])for(const name of ['close','queued'])a[name+'Pct']=+(a[name]*100/(a.samples||1)).toFixed(2)
  const result={map,seed,atStart,peak,seconds:+b.time.toFixed(2),winner:b.winner,lanes,all,bridge,gate,longestStop:+(slowest/3).toFixed(2),
    slams,switched:switched.size,assemblies:assemblies.size,repeatRiders:repeats.size}
  console.log(JSON.stringify(result))
  return result
}
const report=scenarios.map((map,i)=>run(map,2026+i))
if(process.argv[2]){
  await mkdir(dirname(process.argv[2]),{recursive:true})
  await writeFile(process.argv[2],JSON.stringify(report,null,2)+'\n')
}
