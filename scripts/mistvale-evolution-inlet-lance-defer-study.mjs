// A paired refinement of volley. Reuse an identical trajectory only when
// both controllers made exactly the same first decision. A turn delegated to Shoal
// requires its own full game, even in a previously won seat.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {constants,setPriority} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {defer} from './mistvale-evolution-inlet-lance-defer.mjs'
import {coupled} from './mistvale-evolution-inlet-lance-pincer.mjs'
import {opportunities} from './mistvale-evolution-inlet-lance-opportunity.mjs'
import {source,control,trial,eligible} from './mistvale-evolution-inlet-lance-panel.mjs'
import {root as windowRoot} from './mistvale-evolution-inlet-lance-window.mjs'

const eq=assert.deepEqual,parent=windowRoot('volley','leaders')
export const revision=version([...sources('mistvale-evolution-inlet-lance-defer-study.mjs')].sort())
export const root=join(home,'lance-defer',revision)
export async function run(mode,n=360){
  const verify=['verify','replay'].includes(mode)
  assert.ok(['run','verify','follow','replay'].includes(mode)&&Number.isInteger(n)&&n>=1&&n<=360)
  const upstream=get(parent,'plan')
  eq([upstream.split,upstream.name,upstream.rule],['search','volley','leaders'])
  const plan={revision,parent:digest(upstream),order:[26,...upstream.order.filter(j=>j!==26)],
    retrospective:35,protocol:'Defer the whole turn when the first decision has a safer pincer. Others reuse volley. 468026 is the design case.'}
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan)
    rt=runtime()
    for(let i=0;i<n;i++){
      if(stop())return
      const j=plan.order[i],index=upstream.order.indexOf(j),tag='closed-'+i
      const closed=existsSync(join(root,tag+'.json'))
      if(verify)assert.ok(closed)
      while(!existsSync(join(parent,'closed-'+index+'.json'))){
        if(stop())return
        if(mode!=='follow')throw Error('Missing comparison '+j)
        await wait(30000)
      }
      const src=source(j),{m,stamp}=src,seal=get(parent,'closed-'+index)
      eq([seal.j,seal.i,seal.stamp,seal.chain],[j,index,stamp,digest(get(parent,index?'closed-'+(index-1):'plan'))])
      const witness=digest(seal),rows=[]
      if(eligible(m,'leaders')){
        const dir=join(root,'map-'+j),ref=control(src)
        eq(audit(rt,m,ref).repairs,0)
        const starts=opportunities(rt,m,ref,coupled)
        const ticket={i,j,m,chain,witness,starts}
        save(dir,'ticket',ticket,closed||verify)
        const key=digest(ticket)
        eq(seal.rows.map(t=>t.seat),m.seats)
        for(const seat of m.seats){
          if(stop())return
          const prev=seal.rows[seat],signal=starts[seat]
          eq(prev.b,src.rows[seat].b)
          let y=prev.y,link=prev.link,off=prev.off,issued=false
          if(signal?.event.pincer){
            eq(signal.offset,prev.trigger.offset)
            const q=trial(rt,dir,key,m,ref,seat,'defer',defer,null,closed&&!verify?'verify':mode)
            const {one}=verified(dir,key,m,seat,'defer')
            const e=one.orders[seat].find(t=>t.stage==='command/lance')
            assert.ok(!e||e.round>signal.round)
            assert.ok(q.off===null||one.data.trace[q.off][1]>signal.round)
            y=q.y;link=q.link;off=q.off;issued=true
            console.log('defer',j,seat,prev.b.win,prev.y.win,y.win,y.rounds,y.losses,off)
          }else eq(signal,prev.trigger)
          rows.push({seat,b:prev.b,volley:prev.y,issued,y,link,off})
        }
        console.log('closed',j,rows.length)
      }else eq(seal.rows,[])
      const report={i,j,chain,witness,rows}
      save(root,tag,report,closed||verify)
      chain=digest(report)
    }
    if(n===360)save(root,'summary',{chain},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2]?.slice(2),Number(process.argv[3]??360))
}
