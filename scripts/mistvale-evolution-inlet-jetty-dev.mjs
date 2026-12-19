// Additional arm on a previously reserved DEV panel. Freeze all choices
// before any scores. Reuse Shoal outside the specified rule, and report
// the 60 affected maps as the primary comparison.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {sources,native} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {get,save,home,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {setup as parent} from './mistvale-evolution-inlet-harbor-pair-fresh.mjs'
import {duel,route} from './mistvale-evolution-inlet-jetty-duel.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const revision=version([...sources('mistvale-evolution-inlet-jetty-dev.mjs')])
export const root=join(home,'jetty-dev',revision)
const eq=assert.deepEqual,has=(d,k)=>existsSync(join(d,k+'.json'))
export function setup(){
  const p=parent(),{maps}=p.config
  eq([p.key,digest(get(p.dir,'plan')),p.config.opponent],
    ['f2d22711d654adc13b8ec7ea4ccbcb03b7a6f5e6b167a41f39905d227587b365',p.key,opponent])
  validate(maps,'dev')
  const ids=maps.flatMap((m,j)=>m.players===2&&m.config.victory==='leaders'?[j]:[])
  const choices=ids.map(j=>route(maps[j].config))
  eq([ids.length,choices.filter(k=>k==='west').length,choices.filter(k=>k==='refuge').length],[60,40,20])
  const plan={revision,engine:environment(),opponent,source:p.key,split:'dev',ids,choices,
    primary:'Jetty vs Shoal on all 60 duel leader boards, both seats. No retries. Outcomes withheld until both full panels are sealed.',
    other:'Compare to V13.12 and rolling. Use unmodified Shoal on all 300 unaffected maps. No training, no promotion.',
    names:['base','shoal','rolling','jetty']}
  return {p,plan,key:digest(plan)}
}
export async function run(mode){
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    assert.ok(verify||mode==='follow'||mode==='run')
    const {p,plan,key}=setup(),maps=p.config.maps
    save(root,'plan',plan,verify)
    console.log(root,key)
    const M=native(),games=new Map(),stop=()=>!verify&&hasStop()
    function hasStop(){return existsSync(join(root,'STOP'))}
    undo=installKnownForts(M);mask=protectedView(M)
    for(const [index,j] of plan.ids.entries()){
      if(stop())return
      const m=maps[j],check=verify||has(root,'done-'+j)
      eq(plan.choices[index],route(m.config))
      const seats=[]
      for(const seat of m.seats){
        const {one,link,receipt}=runOne(M,mask,m,seat,'duel',root,key,duel,check,false)
        eq([receipt.hash,one.data.repairs],[one.data.hash,[]])
        for(const t of one.orders[seat])eq(one.data.trace[t.offset],[seat,t.round,t.action])
        const id=m.i+'/'+seat
        games.set(id,{link,result:terminal(one.data,seat),combat:one.data.combat,arm:plan.choices[index]})
        seats.push([id,link])
      }
      save(root,'done-'+j,{key,j,seats},check)
      console.log('completed',index+1)
    }
    while(!has(p.dir,'summary')){
      if(stop()||mode==='run')return
      assert.ok(!verify&&alive(p.dir),'Resume harbor-pair-fresh')
      await wait(30000)
    }
    const old=get(p.dir,'rows'),proof=get(p.dir,'summary')
    eq([old.length,digest(old),proof.key,games.size],[1080,proof.hash,p.key,120])
    const all=[],duels=[]
    for(const [j,m] of maps.entries()){
      const seats=old.filter(t=>t.i===m.i)
      eq(get(p.dir,'done-'+j),{key:p.key,j,hash:digest(seats)})
      eq(seats.map(t=>t.seat),m.seats)
      for(const t of seats){
        const path=games.get(t.i+'/'+t.seat)
        eq(!!path,plan.ids.includes(j))
        if(path){
          eq(path.combat,t.combat)
          const item=verified(root,key,m,t.seat,'duel')
          if(t.offset!=null)eq(digest(item.one.data.trace.slice(0,t.offset)),t.prefix)
        }
        const r={i:t.i,seat:t.seat,players:t.players,combat:t.combat,
          results:{...t.results,jetty:path?.result??t.results.shoal},
          routes:{...t.routes,jetty:path?.arm??t.routes.shoal},
          links:{...t.links,jetty:path?.link??t.links.shoal}}
        if(path)duels.push(r)
        all.push(r)
      }
    }
    eq(duels.length,120)
    const summary={key,rows:digest(all),primary:report(duels,plan.names),overall:report(all,plan.names)}
    save(root,'rows',all,verify)
    save(root,'summary',summary,verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
