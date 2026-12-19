// Counterfactual hold-vs-reposition experiment. Replace one physical player,
// keep every other controller and every starting RNG/seat identical.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {setTimeout as sleep} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {limit,source,has,control,setup} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {trial} from './mistvale-evolution-inlet-lance-panel.mjs'
import {observe} from './mistvale-evolution-inlet-lance-sentry-panel.mjs'
import {veto} from './mistvale-evolution-inlet-lance-sentry-veto.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-sentry-loop.mjs')].sort())
export const root=join(home,'lance-sentry-loop',revision)
export const variants=['anchor','reserve']
export const eligible=m=>m.players===2&&m.config.victory==='leaders'
export function protocol(){
  const ref=setup()
  eq(ref.split,'search')
  return {revision,split:ref.split,controls:digest(ref),limit,variants,
    filter:'All leaders duels in index order, both seats, both policies. Commit R4 before loading outcomes.'}
}
export function evidence(data,orders,seat,arm,off,view){
  const seen=orders[seat].filter(t=>t.stage==='command/sentry-veto')
  eq(seen[0]?.offset??null,off)
  for(const t of seen){
    assert.ok(view&&t.offset>=view.off&&t.round>=4)
    eq([data.trace[t.offset],t.arm],[[seat,t.round,t.action],arm])
  }
  eq(new Set(seen.map(t=>t.round)).size,seen.length)
  return seen.map(({round,offset,why,near,guards,adjusted,held})=>({round,offset,why,near,guards,adjusted,held}))
}
export async function run(mode,n=limit){
  assert.ok(['run','verify','replay','follow'].includes(mode)&&Number.isInteger(n)&&n>0&&n<=limit)
  const verify=['verify','replay'].includes(mode),unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const plan=protocol()
    save(root,'plan',plan,verify)
    console.log(root)
    rt=runtime()
    let chain=digest(plan),games=0,changed=0
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      const tag='closed-'+j,closed=existsSync(join(root,tag+'.json'))
      if(verify)assert.ok(closed)
      while(!has(j)){
        if(stop())return
        if(mode!=='follow')throw Error('Pending control '+j)
        await sleep(30000)
      }
      if(stop())return
      const src=source(j),{m,stamp}=src,rows=[]
      let key=null
      if(eligible(m)){
        const d=join(root,'map-'+j),ref=control(src)
        eq(audit(rt,m,ref).repairs,0)
        const views=observe(rt,m,ref.data,4).map(v=>v[4]??null)
        const ticket={m,j,chain,stamp,views,variants}
        save(d,'ticket',ticket,verify||closed)
        key=digest(ticket)
        for(const seat of m.seats){
          const b=src.rows[seat].b,trials={}
          for(const arm of variants){
            if(stop())return
            const t=trial(rt,d,key,m,ref,seat,arm,veto,arm,closed&&!verify?'verify':mode)
            const {one,link}=verified(d,key,m,seat,arm)
            eq([link,b],[t.link,t.b])
            const events=evidence(one.data,one.orders,seat,arm,t.off,views[seat])
            trials[arm]={y:t.y,off:t.off,link,events}
            games++;changed+=+(events.length>0)
            if(!closed)console.log(j,seat,arm,+b.win,+t.y.win,t.y.rounds,events.length)
          }
          rows.push({seat,b,view:views[seat],trials})
        }
      }
      const item={j,i:m.i,stamp,key,chain,rows,games,changed}
      save(root,tag,item,verify||closed)
      chain=digest(item)
      if((j+1)%12===0)console.log('through',j+1,games,changed)
    }
    if(n===limit)save(root,'summary',{chain,games,changed},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
