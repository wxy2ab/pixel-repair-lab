import assert from 'node:assert/strict'
import {Script,createContext} from 'node:vm'
import {join} from 'node:path'
import {grid,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {readModel,origin} from './mistvale-evolution-inlet-outlook-web.mjs'
import {player} from './mistvale-evolution-inlet-advance-policy.mjs'
import {launch} from './mistvale-evolution-inlet-outlook-rank.mjs'
import {arms} from './mistvale-evolution-inlet-outlook-rush.mjs'
import {pack} from './mistvale-evolution-inlet-advance-web-bundle.mjs'

const eq=assert.deepEqual,json=x=>JSON.parse(JSON.stringify(x))
const id='171d2954e46382e36e4bc322023f4b24ac41785b9aaa08378e1235ee02180f80'
export function offline(js){
  const box=createContext({structuredClone},{codeGeneration:{strings:false,wasm:false}})
  const absent='[typeof fetch,typeof WebSocket,typeof require,typeof process,typeof Buffer,typeof XMLHttpRequest]'
  eq(json(new Script(absent).runInContext(box)),Array(6).fill('undefined'))
  return new Script(js+'\n;globalThis.MistvaleAdvance').runInContext(box)
}
// Force the indicated branch for coverage. This is not a ranking experiment.
function wiring(api,kind,arm,M,mask){
  const heads=readModel(),log=[],events=[],inputs=[]
  if(arm!=='frozen'){
    heads.hazard.cuts[heads.hazard.method]=kind==='player'?2:-1
    heads.player={pause:false,margin:.5,evidence:arms.map(()=>3),
      weights:arms.map(k=>Array.from({length:25},(_,j)=>Number(!j&&arm===k)))}
  }
  const choose=x=>{inputs.push(json(x));return arm}
  const base=()=>({next:()=>({kind:'end'})})
  const driver=api[kind](heads,choose)(M,{notify:e=>events.push(json(e))},base,e=>log.push(json(e)))
  return {start:mask.wrap(driver),log,events,inputs}
}
function sample(api,M,mask,map,data,offset,kind,arm){
  const g=open(map.config),actions=[]
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],[data.combat,map.terrain,[]])
    const prefix=data.trace.slice(0,offset)
    for(const [k,n,a] of prefix){
      eq([g.side,g.s.round],[k,n])
      assert.ok(g.act(a))
    }
    const [seat,round]=data.trace[offset]
    eq([g.side,g.s.round,prefix.at(-1)[2].kind],[seat,round,'end'])
    const view=()=>{const v=g.view();v.config.seed=0;return v}
    const pair=[{player,launch},api].map(k=>wiring(k,kind,arm,M,mask))
    const drivers=pair.map(t=>t.start(view()))
    for(let j=0;j<16;j++){
      const [a,b]=drivers.map(d=>json(d.next(view())))
      eq(a,b)
      if(a.kind==='end')break
      assert.ok(g.act(b),'Rejected command '+JSON.stringify(b))
      actions.push(b)
      if(g.side!==seat||g.s.round!==round||g.s.phase!=='playing')break
    }
    const [summary,other]=pair.map(({log,events,inputs})=>({log,events,inputs}))
    eq(summary,other)
    if(arm!=='frozen'){
      const e=summary.log[0]
      eq([e.stage,e.arm],[kind==='player'?'advance':'choice',arm])
      if(kind==='player')eq(summary.inputs,[e.x])
      if(arm==='base')eq(actions,[])
    }
    return {i:map.i,seat,round,offset,prefix:digest(prefix),kind,arm,actions,events:summary.events.length,
      decision:digest(summary)}
  }finally{g.dispose()}
}
export async function check(verify=false){
  const {js,key,bytes,dist,sources}=await pack(verify),api=offline(js)
  const dir=join(grid,'205',id),plan=get(dir,'plan')
  eq([digest(plan),plan.config.split],[id,'search'])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),rows=[]
  try{
    for(const [i,offset] of [[7407,57],[7413,101],[7404,170],[7410,94]]){
      const map=plan.maps.find(t=>t.i===i)
      const {one}=artifact({grid:id,plan,dir},plan.tasks.findIndex(t=>t.i===i),'base')
      for(const kind of ['player','launch'])for(const arm of kind==='player'?
        ['base','together','sprint']:['frozen','base',...arms]){
        rows.push(sample(api,M,mask,map,one.data,offset,kind,arm))
      }
    }
  }finally{mask.close();undo()}
  const commands=rows.flatMap(t=>t.actions).length
  for(const kind of ['player','launch'])for(const arm of ['together','sprint'])
    assert.ok(rows.some(t=>t.kind===kind&&t.arm===arm&&t.actions.length))
  const result={key,bytes,sources,grid:id,model:origin.weights,commands,rows}
  save(dist,'commands',result,verify)
  return result
}
if(import.meta.main){
  const {key,bytes,commands,rows}=await check(process.argv.includes('--verify'))
  console.log({key,bytes,commands,rows:rows.length})
}
