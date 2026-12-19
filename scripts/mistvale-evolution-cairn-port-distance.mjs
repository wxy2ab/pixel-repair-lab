import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installDelta} from './mistvale-evolution-delta-parity.mjs'
import {trainingGame,start} from './mistvale-evolution-cairn-port-confirmed.mjs'
import {home} from './mistvale-evolution-cairn-port-core.mjs'
import {parent} from './mistvale-evolution-cairn-arena.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {complete} from './mistvale-evolution-cairn-port-browser.mjs'

// Diagnostic on one archived search game only. Run the identical history
// four times. At precisely one command vary only the projected distance
// field of the mage. Never change an actual command, menu or trajectory.
const revision=version([import.meta.url,'mistvale-evolution-cairn-port-confirmed.mjs',
  'mistvale-evolution-delta-parity.mjs','mistvale-evolution-cairn-port-browser.mjs',
  '../games/mistvale/engine.js','../games/mistvale/v8-command.js','../games/mistvale/tactics.js'])
const offset=835,id=12,sample=[49,1772,1]
const ends=[{x:14,y:25,z:0},{x:14,y:20,z:0}]

function turn({map,seat,original},publicHost,neutralDistance){
  const M=native(),undo=installKnownForts(M),g=open(map.config),mask=installDelta(M)
  const weights=parent(),model={memory:{},weights:empty()},select=shared(weights.shared)
  const ctx={fallback:v=>adaptiveDriver(M,M.v1313Turn,v,model,select),notify(){}}
  const create=checked(M,ctx,start(M,ctx,weights))
  const distance=M.distanceTo,scenario=M.scenarioMap
  let round,driver,active=false
  try{
    M.scenarioMap=s=>{
      const layout=scenario(s)
      return active&&layout?complete(layout):layout
    }
    function propose(v){
      if(v.round!==round){round=v.round;driver=create(v)}
      return driver.next(v)
    }
    for(const [at,[who,r,command]] of original.one.data.trace.entries()){
      if(who===seat){
        const v=g.view()
        v.config.seed=0
        const fields=[]
        let menu,actor
        if(at===offset){
          actor=v.units.find(u=>u.id===id)
          menu=M.moves(v,id,false)
          const raw=M.mapOf(v),neutral=complete(mask.publicBoard(v).layout)
          // Both versions below see the same public locations and objects.
          // Only the terrain supplied to the one field computation differs.
          const tiles=raw.tiles
          const actual={...neutral,tiles,layers:[{...neutral.layers[0],tiles}]}
          M.distanceTo=(s,u,goals)=>{
            if(u.id!==id)return distance(s,u,goals)
            const restore=M.scenarioMap
            M.scenarioMap=()=>neutralDistance?neutral:actual
            try{
              const f=distance(s,u,goals),before=f(u)
              fields.push({before,after:ends.map(f),score:ends.map(p=>4*(before-f(p)))})
              return f
            }finally{M.scenarioMap=restore}
          }
        }
        active=true
        const action=publicHost?mask.run(v,()=>propose(v)):propose(v)
        active=false
        if(at===offset){
          assert.equal(r,10)
          assert.ok(fields.length&&actor&&menu)
          assert.equal(action.kind,'move')
          assert.equal(action.id,id)
          const index=ends.findIndex(p=>!M.distance(action,p))
          assert.equal(index,Number(neutralDistance))
          const routes=ends.map(p=>{
            const entry=menu.find(x=>!M.distance(x,p))
            assert.ok(entry)
            return {x:p.x,y:p.y,known:M.explored(v,p),cost:entry.cost,
              unknown:entry.path.filter(t=>!M.explored(v,t)).length}
          })
          return {publicHost,neutralDistance,actor:[actor.x,actor.y],round:r,menu:digest(menu),
            options:menu.length,routes,fields,action}
        }
        assert.equal(digest(action),digest(command),'Earlier divergence at '+at)
      }
      assert.ok(g.act(command))
    }
    throw Error('Missing training command')
  }finally{
    M.distanceTo=distance
    M.scenarioMap=scenario
    mask.close()
    g.dispose()
    undo()
  }
}

export function probe(verify=false){
  const example=trainingGame(sample)
  const rows=[]
  for(const publicHost of [false,true])for(const neutral of [false,true]){
    const row=turn(example,publicHost,neutral)
    rows.push(row)
    console.log(publicHost,neutral,row.action,JSON.stringify(row.fields))
  }
  assert.equal(new Set(rows.map(t=>t.menu)).size,1)
  assert.deepEqual(rows[0].fields,rows[2].fields)
  assert.deepEqual(rows[1].fields,rows[3].fields)
  assert.deepEqual(rows[0].action,example.original.one.data.trace[offset][2])
  const out={revision,split:'search',link:example.original.link,sample,offset,id,rows,promotion:false}
  const key=digest([revision,example.original.link])
  write(join(home,'diagnostic-'+key),'distance',out,verify)
  console.log(key)
  return out
}
if(import.meta.main)probe(process.argv.includes('--verify'))
