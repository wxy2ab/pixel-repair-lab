// Reusable one-edit search over a new decision family. A policy hook offers
// choices only to the controlled seat. Keep all responses and costs, including
// unsuccessful attempts and the unchanged part of the turn before the edit.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {session} from './mistvale-evolution-kernel.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {confirm} from './mistvale-evolution-confirm.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'

export function runMenu({row,pool,records},{kind,hook},slot,until,verify){
  return hook(()=>{
    let game,sim,path
    function observe(){
      game=open(row.config)
      sim=session(game,row,pool)
      assert.equal(sim.terrain,row.terrain)
      path=sim.run(null)
      assert.deepEqual(path.outcome,row.root)
      assert.deepEqual(path.trace,row.trace)
      return path.nodes.flatMap((node,at)=>{
        if(node.kind!==kind)return []
        const {offset,round,prefix,natural,options}=node
        return [{at,offset,round,prefix,natural,options,from:node.origin.offset}]
      })
    }
    try{
      const menus=slot(0,observe)
      const plan=menus.flatMap(menu=>menu.options.flatMap((_,choice)=>
        choice===menu.natural?[]:[{menu,choice}]))
      const prior=new Set(records.map(t=>t.outcome.hash)),trials=[]
      for(const [index,{menu,choice}] of plan.slice(0,until).entries()){
        const {at,round,offset,prefix,from,options,natural}=menu
        assert.equal(traceHash(row.trace.slice(0,offset)),prefix)
        assert.equal(from,row.trace.findIndex(([s,r])=>s===row.seat&&r===round))
        const a=options[choice],b=options[natural]
        const edit={at,round,offset,prefix,kind,choice,a,natural:b,naturalIndex:natural,replayFrom:from}
        const trial=slot(index+1,()=>{
          if(!path)assert.equal(digest(observe()),digest(menus))
          const {trace,outcome,cost}=sim.run(path,edit)
          const points=outcome.win?confirm(row,pool,[edit],outcome).points:null
          return {edit,cost,outcome,points,suffix:trace.slice(offset)}
        })
        assert.equal(digest(trial.edit),digest(edit))
        const {cost,outcome,points,suffix}=trial
        assert.equal(traceHash(row.trace.slice(0,offset).concat(suffix)),outcome.hash)
        assert.equal(cost.actions,suffix.length+offset-from)
        assert.equal(outcome.win,row.seat===outcome.winner)
        assert.equal(outcome.timeout,outcome.reason==='timeout')
        assert.deepEqual(row.trace[offset][2],b.action[0])
        assert.deepEqual(suffix[0],[row.seat,round,a.action[0]])
        assert.notDeepEqual(a.action,b.action)
        trials.push({round,name:a.name,old:b.action[0].type,type:a.action[0].type,
          cost:cost.actions,duplicate:prior.has(outcome.hash),win:outcome.win,hash:outcome.hash})
        prior.add(outcome.hash)
        if(outcome.win){
          assert.equal(points[0].a.name,a.name)
          if(verify){
            const replay=confirm(row,pool,[edit],outcome)
            assert.equal(digest(replay.points),digest(points))
          }
          return {trials,available:plan.length,replayed:offset+suffix.length}
        }
        assert.equal(points,null)
      }
      return {trials,available:plan.length,replayed:0}
    }finally{game?.dispose()}
  })
}
