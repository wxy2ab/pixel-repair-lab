// Precommitted switch. Instantiate once per seat, keeping this closure
// across turns. Neither a seed nor a later menu is needed for the decision.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {readPanel} from './mistvale-evolution-routing-games.mjs'
import {metrics,groups} from './mistvale-evolution-circuit-duel-fit.mjs'

const revision=version([import.meta.url,...['circuit-duel-fit','adaptive-driver','adaptive-menu',
  'reactive-format','reactive-union','reactive-play','routing-boards','routing-games',
  'rank-cache','known-forts','runtime'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/circuit-duel/capital',revision)
export const modes=['capital','keepCitadel']
const policy='c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f'
const order=p=>p?.plan?.actions?.[0]
export function change(kind,plans,j){
  if(!j||kind!=='edit-capital')return null
  const a=order(plans[0]),b=order(plans[j])
  if(a?.kind!=='economy'||a.op!=='capital'||b?.kind!=='economy'||b.op!=='capital')throw Error('Unexpected capital order')
  return a.type+'->'+b.type
}
export function blocks(mode,kind,plans,j){
  if(!j||plans[0].x.sides!==2||kind!=='edit-capital')return false
  if(mode==='capital')return true
  if(mode!=='keepCitadel')throw Error('Unknown switch')
  return change(kind,plans,j)==='citadel->haven'
}
export function gate(select,mode='capital',observe=()=>{}){
  let first=true,disabled=false
  return (kind,plans)=>{
    if(disabled)return 0
    const j=select(kind,plans)
    if(first&&j){
      disabled=blocks(mode,kind,plans,j)
      first=false
      observe({kind,j,disabled})
    }
    return disabled?0:j
  }
}
export const driver=(current,mode)=>gate(shared(current),mode)
export function candidate(t){
  const {terrain,i,seat,index,players,menu}=t
  const picks={},wins={base:+t.base.win,shared:+t.shared.win}
  for(const name of modes){
    const arm=menu&&blocks(name,menu.kind,menu.plans,menu.choice)?'base':'shared'
    picks[name]=arm
    wins[name]=+t[arm].win
  }
  return {terrain,i,index,seat,players,picks,wins,change:menu?change(menu.kind,menu.plans,menu.choice):null}
}
export function summary(rows){
  const stats=a=>Object.fromEntries(['base',...modes].map(k=>[k,metrics(a,k)]))
  return {hash:digest(rows),all:stats(rows),
    byBlock:Object.fromEntries([...Map.groupBy(rows,t=>t.index)].map(([k,a])=>[k,stats(a)]))}
}
export function freeze(verify=false){
  const history=[],rows=[]
  for(let index=0;index<=9;index++){
    const {env,book}=readPanel('search',index)
    assert.equal(digest(env.config.policy),policy)
    history.push({index,hash:book.hash})
    for(const r of book.rows.filter(t=>t.players===2)){
      if(r.menu)assert.equal(shared(env.config.policy)(r.menu.kind,r.menu.plans),r.menu.choice)
      else assert.equal(r.base.hash,r.shared.hash)
      rows.push(candidate({...r,index}))
    }
  }
  const prior=groups(rows).map(t=>t.terrain)
  assert.equal(prior.length,120)
  const data=summary(rows)
  const plan={revision,history,prior,policy,fit:digest(data),forward:[10,11,12,13],split:'search',
    players:2,stream:0,opponent:'v1312',maps:48,seats:96,main:'capital',exploratory:'keepCitadel',
    primary:'paired wins vs Shared',test:'two-sided sign by full map',release:false}
  const key=digest(plan),locked=verify||existsSync(join(dir,'seal.json'))
  write(dir,'history',rows,locked)
  write(dir,'summary',data,locked)
  write(dir,'plan',plan,locked)
  write(dir,'seal',{key},locked)
  console.log(JSON.stringify({dir,key,prior:data.all}))
  return {plan,key}
}
export function frozen(){
  const load=k=>read(join(dir,k+'.json'))
  const plan=load('plan'),{key}=load('seal'),stats=load('summary')
  assert.equal(plan.revision,revision)
  assert.equal(key,digest(plan))
  assert.equal(plan.fit,digest(stats))
  assert.equal(stats.hash,digest(load('history')))
  assert.deepEqual(plan.forward,[10,11,12,13])
  assert.equal(plan.policy,policy)
  return {plan,key}
}
if(import.meta.main)freeze(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
