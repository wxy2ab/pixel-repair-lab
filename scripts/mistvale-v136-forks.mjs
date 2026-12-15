// Node-only search adapter. Older benchmark bundles fingerprint the exact
// bytes of mistvale-free-for-all.mjs. Load its factory in a private module
// with two extra methods, without touching the frozen adapter or installing
// its combat/hero hooks a second time. The original may already be imported.
import {registerHooks} from 'node:module'
import {M} from './mistvale-free-for-all.mjs'

const url=new URL('./mistvale-free-for-all.mjs?v136-forks',import.meta.url).href

// Insert these methods inside createFFA so the checkpoint includes the
// private, physical-seat data (even for seats that have been eliminated).
// One clone of the whole graph preserves aliases to the active bag and fog.
// Static map layouts and the original unseen-guardian templates are immutable.
const methods=`
  function snapshot(){
    return structuredClone({s,configs,vaults,losses,commands,outAt,remnantTurns,winner})
  }
  function restore(point){
    if(!maps.has(s.ffaId)||point?.s?.ffaId!==s.ffaId)
      throw Error('Expected a checkpoint from this live FFA game')
    const saved=structuredClone(point)
    // Preserve the references held by callers, the hot-seat closures and the
    // live inventory registry. Remove branch-only keys and restore key order.
    for(const k of Object.keys(s))delete s[k]
    Object.assign(s,saved.s)
    for(const [k,list] of Object.entries({configs,vaults,losses,commands,outAt,remnantTurns}))
      list.splice(0,list.length,...saved[k])
    winner=saved.winner
  }
`

function forkSource(source){
  function index(marker){
    const i=source.indexOf(marker)
    if(i<0||i!==source.lastIndexOf(marker))throw Error('Unexpected FFA adapter near '+marker)
    return i
  }
  // Keep the seat-specific map, legal movement and equipment vault lookups.
  // Negative IDs cannot collide with any game in the original adapter.
  const before=source.slice(0,index('M.relicBonus='))
  const relabel=source.slice(index('function relabel('),index("for(const key of ['heroStats'"))
  const body=source.slice(index('function board('))
  source=before+relabel+body
  const patch=(old,value)=>{
    const i=index(old)
    source=source.slice(0,i)+value+source.slice(i+old.length)
  }
  patch('ffaId:++serial','ffaId:--serial')
  patch('M.dropGear=(s,u)=>s.ffaId&&u.side','M.dropGear=(s,u)=>s.ffaId<0&&u.side')
  patch('return {s,get side()',methods+'  return {snapshot,restore,s,get side()')
  patch('function remnant(){','export function remnant(){')
  return source
}

const hook=registerHooks({load(id,context,next){
  const mod=next(id,context)
  if(id===url)mod.source=forkSource(mod.source.toString())
  return mod
}})
let api
try{api=await import(url)}finally{hook.deregister()}
export const {createFFA,remnant}=api
export {M}
