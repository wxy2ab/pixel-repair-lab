// In-memory boards, with move legality, hex geometry, sight and screening
// supplied by the original engine. No saved match, model or map is loaded.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {build} from 'esbuild'
import {escort} from '../scripts/mistvale-evolution-inlet-lance-merlin-escort.mjs'

const engine=new Script(readFileSync(new URL('../games/mistvale/engine.js',import.meta.url),'utf8'))
const eq=assert.deepEqual
function board(){
  const map={tiles:Array(9).fill('........'),w:8,h:9,spawns:[],loot:[]}
  const unit=(id,type,x,y,side=0)=>({type,id,x,y,z:0,side,hp:44,mp:4,acted:false})
  const lord=unit(1,'leader',3,4),line=unit(2,'armor',2,4),foe=unit(3,'bow',3,1,1)
  const v={side:0,phase:'playing',round:8,config:{sides:2,victory:'leaders'},villages:{},
    units:[lord,line,foe]}
  const M={scenarioMap:()=>map,formation:u=>u.type,skillEffects:()=>({list:[]}),groundPower:()=>0,
    explored:()=>true,stats(u){
      const reach=u.type==='bow'?3:1
      const attacks=[{reach,damage:u.damage??6,strikes:2,magic:!!u.magic}]
      return {reach,attacks,mp:4,hp:44}
    }}
  engine.runInNewContext({MV:M})
  M.combatProfile=()=>({physicalDefense:15,magicDefense:8})
  const net={n:97,h:1,w:Array(97+26).fill(0)}
  net.w[97+5*2]=-4;net.w[97+6*2]=-3
  const run=old=>escort(M,v,net,old)
  return {M,v,map,unit,net,lord,line,foe,run}
}

test('interposes on a newly covered physical ray with an engine-legal friendly move',()=>{
  const {M,v,lord,line,foe,run}=board()
  const before=structuredClone(v),a=run()
  eq(a.action,{kind:'move',id:line.id,x:3,y:3,z:0})
  eq([a.target,a.direct,a.future],[lord.id,1,0])
  assert.ok(a.score>0&&a.fall<.1&&M.canScreen(foe,lord,{...line,...a.action}))
  assert.ok(M.moves(v,line.id).some(p=>p.x===a.action.x&&p.y===a.action.y))
  eq(v,before)
  eq(run(),a)
  Object.assign(line,a.action)
  eq(run(),null)
})

test('a ranged frontliner cannot screen its own previous position',()=>{
  const {M,v,lord,line,foe,run}=board()
  lord.x=7;lord.y=8
  line.x=3;line.type='bow';line.mp=3
  M.formation=u=>u===line||u.id===line.id?'line':u.type
  foe.y=0
  assert.ok(M.canScreen(foe,line,{...line,y:3}))
  eq(run(),null)
  const guard={...line,id:8,type:'armor',x:2,mp:4}
  v.units.push(guard)
  const t=run()
  eq([t.action.id,t.target],[guard.id,line.id])
})

test('one to two turns of pressure require a committed ally and are never logged as direct fire',()=>{
  const {v,lord,foe,unit,run}=board()
  lord.x=7;lord.y=8
  const rear=unit(4,'bow',3,4)
  v.units.push(rear)
  foe.type='line'
  eq(run(),null)
  rear.acted=true
  const a=run()
  eq([a.target,a.direct,a.future],[4,0,1])
  rear.acted=false;rear.mp=2
  eq(run().target,4)
  rear.y=7
  const old=y=>new Map([[foe.id,{side:1,x:3,y}]])
  const approach=run(old(0))
  eq([approach.target,approach.direct,approach.future],[4,0,1])
  eq(run(old(2)),null)
  eq(run(old(0)),approach)
})

test('no magical rays, occupied cover, unready guards, cancelled shots or sacrificial screens',()=>{
  for(const edit of [
    ({foe})=>{foe.magic=true},
    ({foe})=>{foe.damage=30},
    ({line})=>{line.acted=true},
    ({line})=>{line.guard={x:2,y:4}},
    ({line})=>{line.hp=10},
    ({line})=>{line.type='rider'},
    ({line})=>{line.transport={}},
    ({v,unit})=>v.units.push(unit(4,'line',3,3)),
    ({v,unit})=>v.units.push(unit(4,'line',1,4,1)),
    ({net})=>{net.w[97+5*2]=8},
    ({net})=>{net.w[97+6*2]=8},
    ({v})=>{v.side=1},
    ({v})=>{v.phase='won'}
  ]){
    const b=board();edit(b)
    eq(b.run(),null,String(edit))
  }
})

test('rejects unknown and special cells, blocked shots and fabricated paths',()=>{
  for(const edit of [
    ({map})=>{map.tiles[2]='...m....'},
    ({map})=>{map.tiles[3]='...v....'},
    ({map})=>{map.tiles[3]='...k....'},
    ({map})=>{map.loot.push({x:3,y:3})},
    ({map})=>{map.economy={plots:[{x:3,y:3}]}},
    ({M})=>{M.defensePreview=()=>({failed:false})},
    ({v,M})=>{v.fog=true;M.explored=(_,p)=>p.x!==3||p.y!==3},
    ({v,M})=>{v.fog=true;M.explored=(_,p)=>p.y!==2},
    ({M})=>{M.moves=()=>[{x:3,y:3,cost:1,path:[]}]},
    ({M})=>{M.moves=()=>[{x:3,y:3,cost:2,path:[{x:7,y:0},{x:3,y:3}]}]},
    ({M})=>{M.moves=()=>[{x:3,y:3,cost:1,path:[{x:2,y:3}]}]}
  ]){
    const b=board();edit(b)
    eq(b.run(),null,String(edit))
  }
})

test('standalone inference uses only the public encoder and joint prediction',async()=>{
  const file='scripts/mistvale-evolution-inlet-lance-merlin-escort.mjs'
  const r=await build({entryPoints:[file],bundle:true,write:false,platform:'browser',target:'es2022',
    format:'iife',globalName:'support',minify:true,metafile:true})
  eq(Object.values(r.metafile.outputs)[0].imports,[])
  const code=r.outputFiles[0].text
  assert.doesNotMatch(code,/node:|\b(?:fetch|process|require|checkpoint|winner|document|seed|rng|workerData)\b/)
  const web=new Script(code+'\n;support').runInNewContext({})
  const {M,v,net,run}=board()
  eq(JSON.parse(JSON.stringify(web.escort(M,v,net,new Map()))),run())
})
