// Change the firing cell, keeping the target and attack index. Both
// counterfactuals discard the acting player's pending queue in the same way.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {rollout,terminal} from './mistvale-evolution-fork-play.mjs'
const dir=join(root,'training/mistvale/evolution/board')
export function contrast({verify=false}={}){
  const M=runtime(),db=source('7'),task=db.tasks[4],record=db.load(task)
  const {proof:{row},base}=record
  assert.equal(base.hash,'04332128ced9e3e49881fb7e0d1da365eea603b47e41d84c552c8dffe4d979dc')
  const offset=568,[seat,round,original]=base.trace[offset],attack=base.trace[offset+1][2]
  assert.equal(seat,row.seat)
  const game=open(row.config),restore=installKnownForts(M)
  try{
    game.s.rng=game.s.rng>>>0
    for(const [,,a] of base.trace.slice(0,offset))game.act(a)
    const snapshot=game.snapshot()
    const options={road:[original,attack],grass:[{...original,y:20},attack]}
    const point={round,offset,original,options,context:{gold:game.view().gold[0]}}
    const result={task,point,base:terminal(base,seat)}
    for(const [name,[move]] of Object.entries(options)){
      game.restore(snapshot)
      const live=game.view()
      live.config.seed=0
      const cell=M.moves(live,move.id,false).find(p=>M.distance(p,move)===0)
      assert.ok(cell&&M.explored(live,cell))
      game.act(move)
      const s=M.v4Visible(game.view())
      const u=s.units.find(t=>t.id===move.id),v=s.units.find(t=>t.id===attack.target)
      const {dealt,taken,kill}=M.v1311Exchange(s,attack)
      const stats={type:u.type,target:v.type,cost:cell.cost,gap:M.distance(u,v),
        defense:M.terrainInfo(s,u.x,u.y,u,u.z??0).defense,dealt,taken,kill}
      const data=rollout(M,record,point,name)
      const path=join(dir,'ground-'+name+'.json.gz')
      if(!verify&&!existsSync(path))compress(path,data)
      assert.equal(digest(packed(path)),digest(data))
      result[name]={stats,...terminal(data,seat)}
    }
    write(dir,'ground',result,verify)
    return result
  }finally{game.dispose();restore()}
}
if(import.meta.main)console.log(JSON.stringify(contrast(parseArgs({options:{verify:{type:'boolean'}}}).values)))
