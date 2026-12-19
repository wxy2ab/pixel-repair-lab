// Whole-game regression. No indexed moves, previous orders or map keys
// enter player(). A failed reacquisition is preserved for diagnosis.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version,compress} from './mistvale-evolution-jobs.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {player} from './mistvale-evolution-inlet-duet-second.mjs'
import {root as input,extract} from './mistvale-evolution-inlet-duet-second-loop.mjs'

const revision=version([...sources('mistvale-evolution-inlet-duet-recall.mjs')].sort())
export const root=join(home,'duet-recall',revision)
const eq=assert.deepEqual
export function select(history){
  const gain=history.filter(r=>r.y.win&&!r.b.win)
  // Recheck the four most recent saved seats before each tenth game.
  return gain.slice(-4).reverse()
}
export function report(rows){
  return {attempts:rows.length,kept:rows.filter(t=>t.now.win).length,
    exact:rows.filter(t=>t.now.hash===t.old.hash).length,
    improved:rows.filter(t=>improves(t.old,t.now)).length,
    worse:rows.filter(t=>t.now.win&&improves(t.now,t.old)).length,
    lost:rows.filter(t=>!t.now.win).map(t=>[t.i,t.seat])}
}
export async function run(mode,n){
  const plan=get(input,'plan'),verify=mode==='verify'
  assert.ok(['run','verify','follow'].includes(mode)&&Number.isInteger(n)&&n>0&&n<=plan.limit)
  eq(plan.split,'search')
  const unlock=verify?()=>{}:lock(root),p={revision,source:digest(plan),split:'search',interval:10,
    rule:'Every tenth ticket. Test its fixed pre-map weights on up to four previous rescued SEARCH seats. No evaluation games.'}
  let rt
  try{
    save(root,'plan',p,verify)
    console.log(root)
    let chain=p.source,receipt=digest(p)
    const history=[],stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      if(stop())return
      while(!existsSync(join(input,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Missing committed map '+j)
        if(stop())return
        await wait(30000)
      }
      const f=join(input,'map-'+j),ticket=get(f,'ticket'),seal=get(input,'closed-'+j)
      eq([seal.j,seal.ticket,seal.chain,ticket.chain],[j,digest(ticket),chain,chain])
      if((j+1)%p.interval===0){
        const dir=join(root,'before-'+j),cases=select(history),weights=ticket.weights
        const spec={j,receipt,student:digest(weights),ticket:digest(ticket),cases}
        const key=digest(spec),rows=[]
        const archived=existsSync(join(root,'checked-'+j+'.json'))
        save(dir,'ticket',spec,archived||verify)
        if(!archived||verify)eq(extract(j),weights)
        for(const {m,seat,y,link} of cases){
          if(stop())return
          const arm='fixed',file=path(dir,m,seat,arm),fresh=!existsSync(file)
          if(fresh){
            assert.ok(!archived&&!verify)
            rt??=runtime()
            const one=game(rt,m,seat,player,weights),receipt=audit(rt,m,one,seat)
            const request=digest([key,m.i,m.terrain,seat,arm])
            compress(file,{request,one,receipt,link:digest([request,one,receipt])})
          }
          const item=verified(dir,key,m,seat,arm)
          if(!fresh&&(!archived||verify)){
            rt??=runtime()
            eq(audit(rt,m,item.one,seat),item.receipt)
          }
          const now=terminal(item.one.data,seat)
          const row={i:m.i,seat,source:link,link:item.link,old:y,now}
          save(dir,'seat-'+m.i+'-'+seat,row,verify||archived)
          rows.push(row)
          console.log(j,m.i,seat,now.win,now.rounds,now.losses,now.hash===y.hash)
        }
        const data={j,receipt,key,rows,stats:report(rows)}
        save(root,'checked-'+j,data,verify||archived)
        receipt=digest(data)
        console.log('checked',j,JSON.stringify(data.stats))
      }
      const rows=get(f,'rows')
      eq(digest(rows),seal.rows)
      history.push(...rows.filter(t=>t.y.win&&!t.b.win).map(t=>({...t,m:ticket.m})))
      if(history.length>4)history.splice(0,history.length-4)
      chain=digest(seal)
    }
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?get(input,'plan').limit:10)))
}
