// Reprice the same first public contact against the same Shoal opponents.
// No adaptation of the reference player, training data, or prior receipts.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {trial} from './mistvale-evolution-inlet-lance-panel.mjs'
import {root as parent,evidence} from './mistvale-evolution-inlet-lance-starling-loop.mjs'
import {single} from './mistvale-evolution-inlet-lance-starling-shot.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-starling-check.mjs')].sort())
export const root=join(home,'lance-starling-check',revision)
export function run(mode,n){
  const verify=mode==='verify'||mode==='replay'
  assert.ok((verify||mode==='run')&&Number.isInteger(n)&&n>=1&&n<=360)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const p=get(parent,'plan')
    eq(p.split,'search')
    const plan={revision,split:p.split,parent:digest(p),rule:'First public contact. One exchange, no final setup command.'}
    console.log(root)
    save(root,'plan',plan,verify)
    rt=runtime()
    let up=digest(p),chain=digest(plan)
    for(let j=0;j<n;j++){
      const r=get(parent,'closed-'+j),src=source(j),{m,stamp}=src
      eq([r.chain,r.j,r.stamp],[up,j,stamp])
      up=digest(r)
      let row=null
      if(r.record?.view){
        const {seat,b,view,trials}=r.record,d=join(root,'map-'+j)
        const ticket={up,chain,m,j,seat,b,view,old:trials.crown.link},key=digest(ticket)
        save(d,'ticket',ticket,verify)
        const old=verified(join(parent,'map-'+j),r.key,m,seat,'crown')
        eq(old.link,ticket.old)
        const t=trial(rt,d,key,m,control(src),seat,'single',single,{},mode)
        const {one}=verified(d,key,m,seat,'single')
        eq(t.b,b)
        const now=evidence(m,one,t,view,'crown')
        for(const list of Map.groupBy(now.events,e=>e.round).values())
          if(list.length===6)eq(list[5].action.kind,'attack')
        row={key,old:trials.crown.y,now,changed:t.y.hash!==trials.crown.y.hash}
        console.log(j,seat,row.changed,+row.old.win,+now.y.win,now.events.length)
      }
      const item={j,up,chain,row}
      save(root,'closed-'+j,item,verify)
      chain=digest(item)
    }
  }finally{rt?.close();unlock()}
}
if(import.meta.main)run(process.argv[2]?.slice(2),Number(process.argv[3]))
