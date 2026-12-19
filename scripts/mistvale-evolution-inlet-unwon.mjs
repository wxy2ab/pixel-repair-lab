// Follow completed variety maps only. Try every seat in a wave before
// dropping solved seats. Retain failed and duplicate interventions too.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {opponent,runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {actor,menu} from './mistvale-evolution-inlet-grid.mjs'
import {controller as volley} from './mistvale-evolution-inlet-volley-policy.mjs'
import {controller as contact} from './mistvale-evolution-inlet-contact-policy.mjs'
import {tactic} from './mistvale-evolution-inlet-closure-policy.mjs'
import {dispatch} from './mistvale-evolution-inlet-supply-turn.mjs'

const input=join(home,'variety','07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc')
const revision=version([...sources('mistvale-evolution-inlet-unwon.mjs')])
export const root=join(home,'unwon',revision)
export function missing(rows){
  return rows.length>0&&rows.every(t=>Object.values(t.results).every(y=>!y.win))
}
export function waves(group){
  if(!group.includes('/limited/'))return [['advance','rotate'],['rush','volley'],['finish','cover'],['retreat','wall']]
  return [['screen','relay'],['focus','early'],['guild-cover','guild-reserve','line-cover','line-reserve'],
    ['caravan-advance','caravan-rotate','foundry-advance','foundry-rotate'],['advance','rotate','wall','retreat']]
}
export function build(group,arm,config){
  const [first,second]=arm.split('-')
  if(second){
    if(['guild','line'].includes(first))return dispatch(first,second)
    const start=actor(group,first,config)
    return (M,ctx,base,record)=>tactic(M,ctx,start(M,ctx,base,record),second)
  }
  if(['screen','relay'].includes(first))return volley(first)
  if(['focus','early'].includes(first))return contact(first)
  return (M,ctx,base)=>tactic(M,ctx,base,first)
}
export function source(n,previous){
  const proof=get(input,'map-'+n),dir=join(input,''+proof.i),plan=get(dir,'plan'),rows=get(dir,'rows')
  const {map,group}=plan
  assert.deepEqual([proof.j,proof.chain,plan.chain,digest(plan),plan.split,proof.i,digest(rows)],
    [n-1,previous,previous,proof.key,'search',map.i,proof.hash])
  validate([map],'search')
  assert.deepEqual(rows.map(r=>r.seat),map.seats)
  for(const t of rows)assert.deepEqual(Object.keys(t.results).sort(),[...menu(group)].sort())
  return {map,group,dir,rows,proof}
}
function originals(s){
  const {proof,dir,map,rows}=s
  let combat
  for(const t of rows)for(const [arm,y] of Object.entries(t.results)){
    const {one,link}=verified(dir,proof.key,map,arm==='base'?null:t.seat,arm)
    combat??=one.data.combat
    assert.deepEqual([terminal(one.data,t.seat),link,one.data.combat,one.data.repairs],
      [y,t.links[arm],combat,[]])
  }
  return combat
}
function rescue(M,mask,n,s,config,verify,again){
  const {rows,group,map,proof}=s,combat=originals(s),dir=join(root,''+map.i)
  const plan={revision,i:map.i,n,input:digest(proof),waves:waves(group),split:'search'}
  const key=digest(plan)
  save(dir,'plan',plan,verify)
  const history=rows.map(t=>Object.entries(t.results).map(([label,y])=>({
    y,label,link:t.links[label],stream:'variety',page:n})))
  let pending=map.seats
  const trials=[]
  for(const [wave,arms] of plan.waves.entries()){
    for(const arm of arms)for(const seat of pending){
      const driver=build(group,arm,config)
      const {one,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,again)
      assert.deepEqual([one.data.combat,one.data.repairs],[combat,[]])
      const orders=one.orders[seat]
      for(const t of orders)assert.deepEqual(one.data.trace[t.offset],[seat,t.round,t.action])
      const y=terminal(one.data,seat),prior=history[seat].find(t=>t.y.hash===y.hash)
      const newWin=y.win&&!prior
      if(newWin&&!verify&&!again)assert.equal(runOne(M,mask,map,seat,arm,dir,key,driver,true,true).link,link)
      const trial={i:map.i,seat,wave,arm,y,link,duplicate:prior?.label??null,commands:orders.length}
      save(dir,'trial-'+(trials.length+1),trial,verify)
      if(!verify)console.log(JSON.stringify(trial))
      trials.push(trial)
      history[seat].push({label:arm,y,link,stream:'unwon',page:n})
    }
    pending=pending.filter(k=>!history[k].some(t=>t.y.win))
    if(!pending.length)break
  }
  const result={key,pending,trials:trials.length,unique:trials.filter(t=>!t.duplicate).length,
    records:history.map(h=>indexSeat(h))}
  save(dir,'summary',result,verify)
  return {key,pending,trials:result.trials,unique:result.unique,hash:digest(result)}
}
export async function run(limit,verify,again){
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=1080)
  const upstream=get(input,'plan')
  assert.equal(upstream.split,'search')
  const spec={revision,input:digest(upstream),split:'search',opponent,engine:environment()}
  const release=verify?()=>{}:lock(root)
  let undo,mask,M
  try{
    save(root,'plan',spec,verify)
    console.log(root)
    let chain=digest(spec),previous=spec.input
    const focus=[],totals={maps:0,solved:0,seats:0,wins:0,trials:0,unique:0}
    for(let n=1;n<=limit;n++){
      const name='map-'+n
      while(!existsSync(join(input,name+'.json'))){
        if(verify||!alive(input))throw Error('Missing closed variety map '+n)
        await wait(30000)
      }
      const s=source(n,previous),{map,proof}=s,selected=missing(s.rows)
      previous=digest(proof)
      const check=verify||existsSync(join(root,name+'.json'))
      const entry={n,i:map.i,chain,previous,selected}
      if(selected){
        if(!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
        entry.result=rescue(M,mask,n,s,upstream.config,check,again)
        focus.push({i:map.i,pending:entry.result.pending})
        totals.maps++
        totals.seats+=map.players
        totals.wins+=map.players-entry.result.pending.length
        totals.solved+=Number(entry.result.pending.length<map.players)
        totals.trials+=entry.result.trials
        totals.unique+=entry.result.unique
        if(!verify&&process.platform==='win32')setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
      }
      entry.totals=totals
      save(root,name,entry,check)
      chain=digest(entry)
      if(selected||n===limit)console.log(JSON.stringify({n,chain,focus,totals}))
    }
    if(limit===1080)save(root,'summary',{chain,focus,totals},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??1080),process.argv.includes('--verify'),process.argv.includes('--again'))
