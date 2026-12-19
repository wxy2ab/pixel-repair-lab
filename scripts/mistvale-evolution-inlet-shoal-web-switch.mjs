// The shortest games may never reach a post-kill decision. Use an
// additional, separately labelled VM check for actual tactical turns.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {grid,digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {cli,save} from './mistvale-evolution-inlet-purse-web.mjs'
import {home,pack,sandbox} from './mistvale-evolution-inlet-shoal-web.mjs'
import {force} from './mistvale-evolution-inlet-shoal-web-fixtures.mjs'
const eq=assert.deepEqual
const records=[[207,7477,0,['selector','wheel','chase']],[209,7555,1,['rampart','cache']]]
const plain=a=>JSON.parse(JSON.stringify(a))
function sample(M,js,source,j,arm,prior){
  const {plan,rows}=source,{seat,i,results,links}=rows[j],map=plan.maps.find(m=>m.i===i)
  const {one,link}=artifact(source,j,arm),{data:d}=one
  eq([link,terminal(d,seat),d.repairs],[links[arm],results[arm],[]])
  const api=sandbox(js),machine={v1312Model:{},v1312Turn(){}}
  api.install(machine)
  force(machine.v1313Model.weights.campaign,'multi',arm)
  const calls=[],actions=[],begin=api.driver(M,()=>{},t=>calls.push(plain(t)))
  const g=open(map.config)
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[d.combat,map.terrain])
    let turn,round
    for(const [offset,[k,r,a]] of d.trace.entries()){
      eq([k,r],[g.side,g.s.round])
      if(k===seat&&g.s.units.some(t=>!t.side&&t.type==='leader')){
        const v=g.view()
        v.config.seed=0
        if(round!==r){turn=begin(v);round=r}
        const actual=plain(turn.next(v))
        eq(actual,a)
        actions.push([offset,actual])
      }
      assert.ok(g.act(a))
    }
    const decisions=calls.filter(t=>t.stage==='decision')
    eq(calls[0].arm,arm)
    eq(decisions,one.observations.filter(t=>t.value.stage==='decision').map(t=>t.value))
    assert.ok(decisions.length>0)
    const first=d.trace.findIndex((t,k)=>digest(t)!==digest(prior[k]??null))
    assert.ok(first>=0&&d.trace[first][0]===seat)
    return {i,seat,arm,link,selected:decisions[0].arm,round:decisions[0].round,first,
      previous:prior[first]?.[2]??null,changed:d.trace[first][2],commands:actions.length,exact:digest(actions)}
  }finally{g.dispose()}
}
export async function check(verify=false){
  const {key,folder}=await pack(true),js=readFileSync(join(folder,'shoal.js'),'utf8')
  const M=native(),undo=installKnownForts(M),matches=[]
  try{
    for(const [index,i,seat,arms] of records){
      const stamp=get(grid,'batch-'+index),dir=join(grid,String(index),stamp.grid),plan=get(dir,'plan'),rows=get(dir,'rows')
      eq([digest(plan),plan.config.split,digest(rows)],[stamp.grid,'search',stamp.hash])
      const j=rows.findIndex(t=>t.i===i&&t.seat===seat)
      const src={dir,grid:stamp.grid,plan,rows},prior=artifact(src,j,'prior').one.data.trace
      for(const arm of arms)matches.push(sample(M,js,src,j,arm,prior))
    }
  }finally{undo()}
  const output={revision:digest(readFileSync(new URL(import.meta.url),'utf8')),parent:key,split:'search',forced:true,vm:true,matches}
  const dir=join(home,'switch',digest(output))
  if(!verify)mkdirSync(dir,{recursive:true})
  save(dir,'receipt.json',JSON.stringify(output,null,2)+'\n',verify)
  console.log(dir,JSON.stringify(matches.map(t=>[t.arm,t.selected,t.round,t.commands])))
  return output
}
if(import.meta.main)await check(cli())
