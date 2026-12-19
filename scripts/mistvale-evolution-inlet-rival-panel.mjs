// Full intervention matrix. Test the same squad doctrine against every
// known direction, not only directions proposed after the original loss.
import assert from 'node:assert/strict'
import {existsSync,statfsSync} from 'node:fs'
import {join,basename} from 'node:path'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources,native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {root as origin} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {root as scout} from './mistvale-evolution-inlet-scout-fit.mjs'
import {read,initial} from './mistvale-evolution-inlet-ladder-source.mjs'
import {capture} from './mistvale-evolution-inlet-rival-data.mjs'
import {wing} from './mistvale-evolution-inlet-scout-flank.mjs'

const revision=version([...sources('mistvale-evolution-inlet-rival-panel.mjs')].sort())
export const root=join(home,'rival-panel',revision)
const eq=assert.deepEqual
const has=(dir,k)=>existsSync(join(dir,'closed-'+k+'.json'))
export function reference(j,m){
  const d=join(scout,'map-'+j),ticket=get(d,'ticket'),rows=get(d,'rows'),s=get(scout,'closed-'+ticket.k)
  eq([s.j,s.k,s.key,s.rows,ticket.m,rows.map(r=>r.seat)],
    [j,ticket.k,digest(ticket),digest(rows),m,m.seats])
  return rows
}
export const plan={revision,source:basename(scout),split:'search',limit:360,
  rule:'All leader maps with 3 or 4 players and unlimited town actions. R4 marksman for 3, pair for 4. Hold the doctrine and public prefix fixed. Rotate every known rival at each seat against V13.12.'}
export const eligible=m=>m.players>=3&&m.config.victory==='leaders'&&!m.config.townLimits?.actions
export const armFor=n=>n===3?'marksman':'pair'
export function stage(j,prev){
  const {m}=get(join(origin,'map-'+j),'ticket'),s=get(origin,'closed-'+j)
  eq([s.j,s.chain,s.ticket],[j,prev,digest(get(join(origin,'map-'+j),'ticket'))])
  assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
  return {m,source:digest(s)}
}
export async function run(mode,n=360){
  const verify=['verify','replay'].includes(mode)
  assert.ok(['run','follow','verify','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=360)
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    save(root,'plan',plan,verify)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(plan),prev=initial(),count=0
    for(let j=0;j<n;j++){
      const d=join(root,'map-'+j),tag='closed-'+j,closed=has(root,j)
      if(verify)assert.ok(closed)
      while(!has(origin,j)){
        if(stop())return
        if(mode!=='follow')throw Error('Incomplete selfplay input '+j)
        await wait(20000)
      }
      if(stop())return
      const {m,source}=stage(j,prev)
      let page=null,key=null
      if(eligible(m)){
        const src=read(j,prev),ref=src.ref.one.data,arm=armFor(m.players)
        const view=capture(M,mask,m,ref)
        const ticket={j,chain,source,m,arm,view}
        save(d,'ticket',ticket,closed||verify)
        key=digest(ticket)
        const alts=[]
        for(const t of view.rows){
          for(let rank=1;rank<t.choices.length;rank++){
            if(stop())return
            if(!verify){
              const fs=statfsSync(root)
              assert.ok(fs.bavail*fs.bsize>=5*1024**3)
            }
            const name=arm+'-rank'+rank,spec={arm,name,rank}
            const q=runOne(M,mask,m,t.seat,name,d,key,wing(spec),closed||verify,mode==='replay')
            const {data,orders}=q.one,events=orders[t.seat]
            eq([data.terrain,data.combat,q.receipt.repairs],[m.terrain,ref.combat,0])
            eq(data.trace.slice(0,t.offset),ref.trace.slice(0,t.offset))
            if(!events.length)eq(data,ref)
            else{
              eq(events[0].opponent,t.choices[rank].side)
              for(const e of events)eq(data.trace[e.offset],[t.seat,e.round,e.action])
            }
            const y=terminal(data,t.seat)
            alts.push({seat:t.seat,rank,link:q.link,y})
            count++
            if(!closed)console.log('rotation',j,t.seat,rank,+y.win,y.rounds)
          }
        }
        // Scout writes its pages in its own order. Check the exact map ticket.
        const path=join(scout,'map-'+j)
        while(!existsSync(join(path,'ticket.json'))||!has(scout,get(path,'ticket').k)){
          if(stop())return
          if(mode!=='follow')throw Error('Incomplete reference '+j)
          await wait(20000)
        }
        const original=reference(j,m)
        page={...view,rows:view.rows.map(t=>{
          const {b,arms}=original[t.seat],a=arms[arm]
          eq(b,src.rows[t.seat].b)
          if(a.first)eq(a.first.focus,t.choices[0].side)
          const ys=[a.y,...alts.filter(p=>p.seat===t.seat).map(p=>p.y)]
          eq(ys.length,t.choices.length)
          return {...t,base:b,ys,links:[a.link,...alts.filter(p=>p.seat===t.seat).map(p=>p.link)]}
        })}
        console.log('closed',j,count,page.rows.map(t=>t.ys.map(y=>+y.win).join('')).join('/'))
      }
      const s={j,chain,source,key,count,page}
      save(root,tag,s,closed||verify)
      prev=source;chain=digest(s)
    }
    if(n===plan.limit)save(root,'summary',{count,chain},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
