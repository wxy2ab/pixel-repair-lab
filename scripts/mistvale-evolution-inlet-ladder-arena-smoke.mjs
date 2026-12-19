// On one existing SEARCH board only, wrap each Shoal seat in turn
// with a disabled attack selector. All commands must remain identical.
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {census} from './mistvale-evolution-inlet-jetty-source.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,game,audit,divergence,release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {player} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {validate} from './mistvale-evolution-tideline-base.mjs'
const eq=assert.deepEqual
export const root=join(home,'..','inlet-ladder-arena-smoke')
export function smoke(verify=false){
  const {maps,proof}=census(),m=maps.find(x=>x.i===8278)
  validate([m],'search')
  eq([m.players,m.config.fog],[3,'partial'])
  const model={live:null,margin:0.04}
  const revision=version([import.meta.url,'mistvale-evolution-inlet-ladder-arena-game.mjs',
    'mistvale-evolution-inlet-selfplay-policy.mjs','mistvale-evolution-inlet-shoal-web-policy.mjs'])
  const plan={revision,split:'search',proof,release,map:m,model}
  const rt=runtime()
  try{
    const rows=[]
    let original
    for(const k of [null,...m.seats]){
      const file=join(root,(k===null?'shoal':'seat-'+k)+'.json.gz')
      if(!verify&&!existsSync(file)){
        let injected=0
        const adapter=(build,weights)=>{
          injected++
          eq(weights,model)
          return player(build,weights)
        }
        const one=k===null?game(rt,m):game(rt,m,k,adapter,model)
        eq(injected,+(k!==null))
        audit(rt,m,one,k)
        save(root,'plan',plan)
        compress(file,{key:digest(plan),seat:k,one})
      }
      const a=packed(file)
      eq([a.key,a.seat],[digest(plan),k])
      const one=a.one,receipt=audit(rt,m,one,k)
      eq(one.openings,['selector','prior','prior'])
      if(k===null)original=one
      else{
        eq(divergence(original.data,one.data,k),null)
        eq(one,original)
      }
      rows.push({seat:k,link:digest(a),receipt,openings:one.openings})
    }
    eq(get(root,'plan'),plan)
    const result={key:digest(plan),i:m.i,split:'search',games:rows.length,equal:rows.length-1,rows}
    save(root,'verified',result,verify)
    return result
  }finally{rt.close()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(['--search','--verify'].includes(process.argv[2]))
  console.log(JSON.stringify(smoke(process.argv[2]==='--verify')))
}
