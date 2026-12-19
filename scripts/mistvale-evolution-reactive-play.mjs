// Direct play only. Runtime and visibility hooks belong to the caller.
import assert from 'node:assert/strict'
import {M} from './mistvale-v13-auto-search.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'

export function playRules({row,pool},stream,decide=null){
  const {seat,config,rival}=row
  assert.ok(Number.isSafeInteger(stream)&&stream>=0&&stream<=0xffffffff)
  assert.ok(Number.isInteger(seat)&&seat>=0&&seat<config.races.length)
  assert.ok(decide===null||typeof decide==='function')
  const game=open(config)
  try{
    const combat=game.s.rng=(game.s.rng+Math.imul(stream,0x9e3779b9))>>>0
    const terrain=digest(M.mapOf(game.view()).tiles)
    if(row.terrain!==undefined)assert.equal(terrain,row.terrain,'Terrain mismatch')
    const original=game.view
    game.view=()=>{
      const v=original()
      v.config.seed=0
      return v
    }
    const menus=[],trace=[]
    function select(kind,plans,natural=0){
      const choice=decide(kind,plans,natural)
      assert.ok(Number.isInteger(choice)&&choice>=0&&choice<plans.length,'Invalid menu choice')
      menus.push({kind,plans,choice,offset:trace.length,round:game.s.round})
      return choice
    }
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat){
        if(rival==='champion'||rival==='previous')return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
        return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      }
      const model={memory,weights:pool.champion}
      return decide?v=>adaptiveDriver(M,M.v1313Turn,v,model,select):v=>M.v1313Turn(v,model)
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    const hash=digest(trace.map(a=>JSON.stringify(a)+'\n').join(''))
    return {combat,terrain,trace,hash,win:result.winner===seat,result,menus}
  }finally{game.dispose()}
}
