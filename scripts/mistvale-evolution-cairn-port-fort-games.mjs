// Fort uses the same #63 defensive estimator and confirmed-only offensive
// policy on every verification. Search maps only. No results used for selection.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check as replay} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {modes} from './mistvale-evolution-sally-confirmed.mjs'
import {responses} from './mistvale-evolution-cairn-shelter.mjs'
import {get,pinned,verified,home as archive} from './mistvale-evolution-cairn-arena.mjs'
import {observer,fight} from './mistvale-evolution-cairn-public.mjs'
import {home,training,fitKey} from './mistvale-evolution-cairn-port-core.mjs'
import {series} from './mistvale-evolution-cairn-port-keep.mjs'
import {inspect} from './mistvale-evolution-cairn-port-games.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['cairn-port-core','cairn-port-games','cairn-arena','cairn-public','cairn-blend','cairn-shelter',
    'sally-chance','sally-confirmed','toll-eval-control','delta-parity','known-forts'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const fort={attack:modes.confirmed,guard:responses.keep}
export const examples=[[67,2418,0],[67,2431,0],[64,2312,1]]
export function describe(one,seat){
  const stats=inspect(one,seat)
  const defenses=one.orders[seat].filter(t=>t.stage==='command/shelter')
  const rally=defenses.filter(t=>t.why==='rally')
  for(const event of rally)assert.deepEqual([event.action.kind,event.action.skill],['skill','rally'])
  assert.equal(stats.raider,one.orders[seat].filter(t=>t.stage==='command/sally').length)
  assert.equal(stats.blind,0)
  return {...stats,rally:rally.length,screen:defenses.filter(t=>t.why==='screen').length}
}
export function lineup(){
  const {weights,source}=training('raider+keep')
  const dir=join(archive,'series',series),ref=get(dir,'plan')
  assert.deepEqual([digest(ref),ref.split,ref.model,ref.weights,ref.source,source.last,fort.attack.blind],
    [series,'search',digest(weights.model),pinned,fitKey,63,0])
  const entries=examples.map(([index,i,seat],j)=>{
    const map=ref.maps.find(t=>t.i===i)
    assert.deepEqual([map.index,map.config.sides],[index,j+2])
    assert.ok(map.config.seed>0&&map.config.seed<0x80000000)
    const seed=verified(dir,series,map,seat,'hold')
    const stats=describe(seed.one,seat)
    assert.ok(stats.shots&&stats.rally)
    return {index,map,seat,prior:seed.link,combat:seed.one.data.combat}
  })
  const plan={revision,series,split:'search',fort,examples,weights:pinned,source,inputs:entries.map(t=>t.prior)}
  const key=digest(plan)
  return {key,dir:join(home,'fort-games-'+key),plan,entries,weights:{...weights,attack:'confirmed'}}
}
export function fixtures(verify=false,repeat=false){
  const {key,dir,plan,entries,weights}=lineup()
  write(dir,'plan',plan,verify)
  const M=native(),undo=installKnownForts(M),mask=observer(M),games=[]
  try{
    for(const {index,map,seat,prior,combat} of entries){
      const request=digest([key,map.i,map.terrain,seat,prior])
      const path=join(dir,'game-'+map.i+'-'+seat+'.json.gz')
      const play=()=>fight(M,mask,weights,weights.model,map,seat,fort)
      if(!existsSync(path)){
        assert.ok(!verify)
        const one=play(),receipt=replay(M,map,one,seat)
        compress(path,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const saved=packed(path),{one,link,receipt}=saved
      assert.deepEqual([saved.request,link,one.data.terrain,one.data.combat,one.data.repairs],
        [request,digest([request,one,receipt]),map.terrain,combat,[]])
      assert.deepEqual(replay(M,map,one,seat),receipt)
      if(repeat)assert.equal(digest(play()),digest(one))
      const stats=describe(one,seat)
      console.log(map.i,seat,JSON.stringify(stats))
      games.push({key,link,map,seat,index,stats,game:one})
    }
  }finally{mask.close();undo()}
  const rows=games.map(({map,index,seat,link,stats,game})=>({index,i:map.i,seat,players:map.config.sides,
    fog:map.config.fog,link,hash:game.data.hash,stats}))
  write(dir,'rows',rows,verify)
  write(dir,'summary',{key,hash:digest(rows),promotion:false},verify)
  return {key,dir,games,weights}
}
if(import.meta.main)console.log(fixtures(process.argv.includes('--verify'),process.argv.includes('--repeat')).dir)
