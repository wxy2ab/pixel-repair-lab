// Compare complete executions on two different boards per previously
// absent scenario. Freeze the player and search order for the second set.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {queue} from './mistvale-evolution-inlet-gap-bank.mjs'
import {root as parent} from './mistvale-evolution-inlet-gap.mjs'
import {context,learn,compare} from './mistvale-evolution-inlet-variety-learn.mjs'
import {controller as old} from './mistvale-evolution-inlet-contact-policy.mjs'
import {controller,arms} from './mistvale-evolution-inlet-volley-policy.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
const revision=version([...sources('mistvale-evolution-inlet-prospect-gap.mjs')])
export const root=join(home,'prospect-gap',revision)
const menu=['base','focus',...arms]

export function credits(row,history){
  const seen=new Set(Object.values(history).map(y=>y.hash))
  const extra=[],better=[],old=Object.values(history).filter(y=>y.win)
  for(const arm of menu){
    const y=row.results[arm]
    if(!seen.has(y.hash)){
      extra.push(arm)
      if(y.win&&old.every(b=>strict(b,y)))better.push(arm)
    }
    seen.add(y.hash)
  }
  return {extra,better,rescued:!old.length&&better.length>0,improved:!!old.length&&better.length>0}
}
function score(rows,model){
  const stats=compare(model,rows.map(r=>r.results))
  const count=f=>rows.filter(f).length
  stats.rescued=count(r=>r.credit.rescued)
  stats.improved=count(r=>r.credit.improved)
  stats.different=count(r=>r.results.relay.hash!==r.results.screen.hash)
  stats.newTraces=rows.reduce((n,r)=>n+r.credit.extra.length,0)
  for(const a of menu){
    stats[a+'Wins']=count(r=>r.results[a].win)
    stats[a+'Timeouts']=count(r=>r.results[a].timeout)
    stats[a+'Gained']=count(r=>r.results[a].win&&!r.results.base.win)
    stats[a+'Lost']=count(r=>!r.results[a].win&&r.results.base.win)
    stats[a+'Better']=count(r=>r.results.base.win&&strict(r.results.base,r.results[a]))
  }
  return stats
}
export async function run(limit,mode){
  const bank=queue(),source=get(parent,'plan'),verify=mode==='verify'
  assert.deepEqual([source.bank,source.engine,source.opponent,source.split],[bank.key,environment(),opponent,'search'])
  const jobs=bank.maps.map((map,j)=>({map,j})).filter(({map:m})=>m.config.victory==='leaders'&&m.config.townLimits?.actions)
  assert.equal(jobs.length,26)
  assert.deepEqual(jobs.slice(0,13).map(t=>t.map.cell),jobs.slice(13).map(t=>t.map.cell))
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=jobs.length&&['run','follow','verify'].includes(mode))
  const spec={revision,parent:digest(source),menu,split:'search',jobs,freeze:13}
  const done=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    save(root,'plan',spec,verify)
    console.log(root)
    const past=[],totals=[{},{}]
    let chain=digest(spec)
    for(const [n,{map,j}] of jobs.slice(0,limit).entries()){
      const {i}=map,dir=join(root,String(i)),raw=join(parent,String(i))
      const name='map-'+(n+1),closed=existsSync(join(root,name+'.json'))
      const model=learn(past.slice(0,13),context(map.config),menu)
      const plan={chain,map,model,n,j,split:'search'},key=digest(plan)
      save(dir,'plan',plan,closed||verify)
      const label='map-'+(j+1),file=join(parent,label+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(parent))await wait(5000)
      if(!existsSync(file)&&!verify)return
      const stamp=get(parent,label),meta=get(raw,'plan'),earlier=get(raw,'rows')
      assert.deepEqual([stamp.i,stamp.j,stamp.hash,stamp.key,meta.map,meta.split,earlier.map(r=>r.seat)],
        [i,j,digest(earlier),digest(meta),map,'search',map.seats])
      const ref=verified(raw,stamp.key,map,null,'base')
      assert.deepEqual(check(M,map,ref.one,null),ref.receipt)
      const rows=[]
      for(const seat of map.seats){
        const before=earlier[seat],base=terminal(ref.one.data,seat)
        assert.deepEqual([before.links.base,before.results.base],[ref.link,base])
        const row={i,seat,links:{base:ref.link},results:{base},actions:{}}
        for(const arm of model.order){
          if(arm==='base')continue
          const driver=arm==='focus'?old(arm):controller(arm)
          const {one,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,verify)
          assert.deepEqual([one.data.combat,one.data.repairs],[ref.one.data.combat,[]])
          for(const e of one.orders[seat])assert.deepEqual(one.data.trace[e.offset],[seat,e.round,e.action])
          row.links[arm]=link
          row.results[arm]=terminal(one.data,seat)
          row.actions[arm]=one.observations.map(e=>[e.offset,e.value.stage,e.value.why??null])
        }
        row.credit=credits(row,before.results)
        save(dir,'seat-'+seat,row,closed||verify)
        rows.push(row)
        console.log(JSON.stringify({i,seat,won:menu.filter(a=>row.results[a].win),...row.credit}))
      }
      const stats=score(rows,model),total=totals[Number(n>=13)]
      for(const [k,v] of Object.entries(stats))total[k]=(total[k]??0)+v
      const page={chain,key,n,i,source:digest(stamp),hash:digest(rows),stats,totals}
      save(dir,'rows',rows,closed||verify)
      save(root,name,page,closed||verify)
      chain=digest(page)
      past.push({i,x:model.x,results:rows.map(r=>r.results)})
      console.log(JSON.stringify({n:n+1,stats}))
    }
    if(limit===jobs.length)save(root,'summary',{chain,totals,maps:limit},verify)
  }finally{mask.close();undo();done()}
}
if(import.meta.main)await run(Number(process.argv[2]??26),process.argv[3]?.slice(2)??'run')
