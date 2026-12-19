// Public formation controller. Evaluate all seats of each archived training
// game. A no-change path is reusable only after scanning every base decision
// that can open the intervention, and replaying the complete original.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {variants,rally} from './mistvale-evolution-inlet-rally-policy.mjs'

const parent='3ec8cb971de9e601d9923b4edeb9798342faf038cbbcce3f99fe8f3628f17c02'
const gap=join(home,'gap',parent)
export const revision=version([...sources('mistvale-evolution-inlet-rally.mjs')])
export const root=join(home,'rally',revision)
const styles=Object.keys(variants)
export function triggers(M,mask,map,data){
  const g=open(map.config)
  const first=map.seats.map(()=>({}))
  try{
    assert.equal(g.s.rng>>>0,data.combat)
    let previous,orphan=false
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.ok(k===g.side&&g.s.round===r)
      // Match play()'s separate remnant driver, including an orphaned
      // force that lost its lord midway through its own turn.
      if(!previous||previous.k!==k||previous.r!==r||previous.end)orphan=false
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        g.remnantTurns[k]++
      }
      previous={k,r,end:a.kind==='end'}
      if(!orphan&&(a.kind==='order'||a.kind==='attack')&&!g.s.commands[0].used&&
          g.s.commands[0].points>=M.commandTypes.charge.cost){
        const live=g.view()
        live.config.seed=0
        const byDepth=new Map()
        for(const method of styles){
          if(first[k][method])continue
          const depth=variants[method].depth+'/'+(variants[method].width??96)
          if(!byDepth.has(depth)){
            const sample=[]
            const driver=rally(M,{notify:t=>sample.push(t)},()=>({next:()=>a}),()=>{},method)
            mask.wrap(driver)(live).next(live)
            byDepth.set(depth,sample.length>0)
          }
          if(byDepth.get(depth))first[k][method]={offset,round:r}
        }
      }
      assert.ok(g.act(a))
    }
    assert.deepEqual(g.result(),data.result)
    return first
  }finally{g.dispose()}
}
function origin(n){
  const stamp=get(gap,'map-'+n),src=join(gap,String(stamp.i)),p=get(src,'plan'),map=p.map
  assert.deepEqual([stamp.j,p.split,p.chain,digest(p),map.i],[n-1,'search',stamp.chain,stamp.key,stamp.i])
  validate([map],'search')
  return {map,stamp,src}
}
export function collect(M,mask,dir,key,n,verify){
  const {map,src,stamp}=origin(n)
  const old=verified(src,stamp.key,map,null,'base')
  assert.deepEqual(check(M,map,old.one,null),old.receipt)
  const data=old.one.data
  const first=triggers(M,mask,map,data),rows=[]
  for(const seat of map.seats){
    const baseline=terminal(data,seat),results={base:baseline},links={base:old.link}
    for(const method of styles){
      const hit=first[seat][method]
      // Always run the initial diagnostic case, including its negative controls.
      if(!hit&&map.i!==432012){
        results[method]=baseline
        links[method]=old.link
        continue
      }
      const driver=(...args)=>rally(...args,method)
      const {one,link,receipt}=runOne(M,mask,map,seat,method,dir,key,driver,verify,verify)
      const d=one.data,commands=one.orders[seat]
      assert.deepEqual([d.hash,d.combat,d.repairs,commands[0]?.offset],[receipt.hash,data.combat,[],hit?.offset])
      if(hit)assert.deepEqual(d.trace.slice(0,hit.offset),data.trace.slice(0,hit.offset))
      else assert.deepEqual(d.trace,data.trace)
      for(const o of commands)assert.deepEqual(d.trace[o.offset],[seat,o.round,o.action])
      results[method]=terminal(d,seat)
      links[method]=link
      console.log(JSON.stringify({i:map.i,seat,method,hit,orders:commands.length,
        win:results[method].win,round:results[method].rounds,losses:results[method].losses}))
    }
    rows.push({i:map.i,seat,first:first[seat],results,links})
  }
  return {n,stamp,rows}
}
export function stats(rows){
  const score={}
  for(const method of styles){
    const count=fn=>rows.filter(fn).length
    score[method]={seats:rows.length,triggered:count(t=>t.first[method]),
      changed:count(t=>t.results.base.hash!==t.results[method].hash),
      wins:count(t=>t.results[method].win),base:count(t=>t.results.base.win),
      gained:count(t=>!t.results.base.win&&t.results[method].win),
      lost:count(t=>t.results.base.win&&!t.results[method].win)}
  }
  return score
}
export async function run(limit,mode){
  const verify=mode==='verify'
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=80&&['follow','run','verify'].includes(mode))
  const anchor=Array.from({length:19},(_,i)=>i+1).find(n=>get(gap,'map-'+n).i===432012)
  assert.ok(anchor)
  const order=[anchor,...Array.from({length:80},(_,i)=>i+1).filter(n=>n!==anchor)]
  const spec={revision,source:digest(get(gap,'plan')),order,primary:'wing',split:'search',variants}
  const key=digest(spec)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),release=verify?()=>{}:lock(root)
  try{
    save(root,'plan',spec,verify)
    console.log(JSON.stringify({revision,key,limit,mode}))
    const all=[],paired=[]
    let chain=key
    for(const [j,n] of order.slice(0,limit).entries()){
      const file=join(gap,'map-'+n+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(gap))await wait(15000)
      if(mode==='follow'&&!existsSync(file))return
      const name='page-'+(j+1),dir=join(root,String(n)),closed=existsSync(join(root,name+'.json'))
      const results=closed&&!verify?get(dir,'records'):collect(M,mask,dir,key,n,verify)
      assert.deepEqual([results.n,results.stamp],[n,get(gap,'map-'+n)])
      save(dir,'records',results,closed||verify)
      all.push(...results.rows)
      if(n>40)paired.push(...results.rows)
      const report={chain,n,i:results.stamp.i,hash:digest(results),totals:stats(all),
        transfer:stats(all.filter(t=>t.i!==432012)),otherLayouts:stats(paired)}
      save(root,name,report,closed||verify)
      chain=digest(report)
      console.log(JSON.stringify({name,n,i:report.i,total:report.totals.wing}))
    }
  }finally{mask.close();undo();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??80),process.argv[3]?.replace(/^--/,'')??'run')
