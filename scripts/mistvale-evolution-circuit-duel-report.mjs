// Descriptive strata only. The controller and all alternatives were
// frozen independently before reading these post-treatment features.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {groups,metrics} from './mistvale-evolution-circuit-duel-fit.mjs'
import {archive,dir as receipts,parent,folder} from './mistvale-evolution-circuit-duel-replay.mjs'

const revision=version([import.meta.url,'mistvale-evolution-circuit-duel-fit.mjs','mistvale-evolution-circuit-duel-replay.mjs'])
export const dir=join(folder,'diagnosis',revision)
const count=(rows,f)=>rows.filter(f).length
const sum=(rows,f)=>rows.reduce((n,t)=>n+Number(f(t)),0)
const key=t=>t.i+'-'+t.seat
const parts=(rows,f,fn)=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,a])=>[k,fn(a)]))
export function events(t){
  const {own,foe,contact,firstStrike,earlyIn,earlyOut}=t
  const who=!own&&!foe?'none':!own?'opponent':!foe?'ours':own.offset===foe.offset?'simultaneous':
    own.offset<foe.offset?'ours':'opponent'
  const delay=own&&contact?own.round-contact.round:null
  const timing=!own?'survived':!contact||own.offset<contact.offset?'beforeCombat':
    delay===0?'contactRound':delay<=2?'oneOrTwoLater':'later'
  const first=!contact?'none':contact.own?'ours':'opponent'
  const beforeShot=!!own&&(!firstStrike||own.offset<firstStrike.offset)
  return {who,first,timing,beforeShot,delay,round:contact?.round??null,
    earlyNet:earlyIn-earlyOut,earlyIn,earlyOut}
}
export function describe(row){
  const {terrain,players,index,i,seat,stage,round,rule,mode,fields,menu,
    variants:v,world,size,fog,wealth,selected}=row
  const w={...v,selected:v[selected]}
  const wins=Object.fromEntries(Object.entries(w).map(([k,t])=>[k,+t.win]))
  const oracle=+(!!wins.shared||!!wins.staged||!!wins.response)
  const plus=+(!!oracle||!!wins.base)
  const before=events(v.shared),after=events(w.selected)
  const aimed=after.earlyNet-before.earlyNet
  const gap=before.round===null||round===null?null:before.round-round
  return {terrain,players,index,i,seat,stage,round,rule,mode,size,fog,wealth,menu,world,
    picks:{selected},wins:{...wins,oracle,plus},before,after,aimed,gap,
    choke:fields?.choke??null,visible:fields?.visible??null,
    delta:wins.selected-wins.shared,legacy:wins.shared-wins.base}
}
export function table(rows){
  const n=rows.length,gained=count(rows,t=>t.delta>0),lost=count(rows,t=>t.delta<0)
  const maps=Map.groupBy(rows,t=>t.terrain)
  return {n,maps:maps.size,base:sum(rows,t=>t.wins.base),shared:sum(rows,t=>t.wins.shared),
    staged:sum(rows,t=>t.wins.staged),response:sum(rows,t=>t.wins.response),
    chosen:sum(rows,t=>t.wins.selected),oracle:sum(rows,t=>t.wins.oracle),gained,lost,net:gained-lost,
    better:count([...maps.values()],a=>sum(a,t=>t.delta)>0),
    worse:count([...maps.values()],a=>sum(a,t=>t.delta)<0),
    legacyGain:count(rows,t=>t.legacy>0),legacyLoss:count(rows,t=>t.legacy<0)}
}
function compare(rows,f){return parts(rows,f,table)}
export function cuts(rows){
  const before=groups(rows.filter(t=>t.index<=7)).map(t=>t.rows[0].world)
  assert.ok(before.length)
  return Object.fromEntries(['blocked','forest','high','crossing','water','landCover'].map(k=>{
    const a=before.map(t=>t[k]).sort((a,b)=>a-b)
    return [k,(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2]
  }))
}
const cut=(n,v)=>n===null?'none':n<=v?'low':'high'
function summary(rows,thresholds){
  const reports=Object.fromEntries(['shared','selected'].map((k,i)=>{
    const label=i?'after':'before'
    return [k,{deathsFirst:compare(rows,t=>t[label].who),
      beforeShot:compare(rows,t=>t[label].beforeShot),when:compare(rows,t=>t[label].timing),
      firstStrike:compare(rows,t=>t[label].first),
      lossAtContact:sum(rows,t=>t[label].earlyOut),inflictedAtContact:sum(rows,t=>t[label].earlyIn),
      earlyBalance:compare(rows,t=>Math.sign(t[label].earlyNet))}]
  }))
  return {all:table(rows),paired:metrics(rows,'selected'),route:metrics(rows,'shared','base'),policy:reports,
    byBlock:compare(rows,t=>t.index),mode:compare(rows,t=>t.mode),rule:compare(rows,t=>t.rule),
    size:compare(rows,t=>t.size),fog:compare(rows,t=>t.fog),joint:compare(rows,t=>t.mode+'-'+t.rule),
    menu:compare(rows,t=>t.menu??'unchanged'),stage:compare(rows,t=>t.stage),
    wealth:compare(rows,t=>t.wealth),visible:compare(rows,t=>t.visible),seat:compare(rows,t=>t.seat),
    choke:compare(rows,t=>cut(t.choke,0)),
    terrain:Object.fromEntries(Object.entries(thresholds).map(([k,z])=>[k,compare(rows,t=>cut(t.world[k],z))])),
    contact:compare(rows,t=>t.before.round===null?'none':t.before.round<=10?'by10':t.before.round<=15?'11to15':'later'),
    preparation:compare(rows,t=>t.gap===null?'none':t.gap<=0?'already':t.gap<=3?'oneToThree':'longer'),
    earlySwing:compare(rows,t=>Math.sign(t.aimed)),
    lossesMoved:compare(rows,t=>Number(t.after.beforeShot)-Number(t.before.beforeShot)),
    blindSpots:rows.filter(t=>!t.wins.plus).map(key),
    missed:rows.filter(t=>!t.wins.selected&&t.wins.oracle).map(key),
    gains:rows.filter(t=>t.delta>0).map(key),losses:rows.filter(t=>t.delta<0).map(key)}
}
export function report(verify=false){
  const {plan,summary:holdout,train,test}=archive(),readLog=k=>read(join(receipts,k+'.json'))
  const rows=readLog('rows'),past=readLog('prior'),link=readLog('summary')
  assert.deepEqual([link.parent,link.prior,link.forward,link.rows],[parent,digest(past),digest(holdout),digest(rows)])
  const matches=train.concat(test)
  for(const [j,t]of rows.entries()){
    const {item,hash}=readLog('seats/'+key(t))
    assert.deepEqual([digest(item),digest(t),t.link],[hash,hash,matches[j].link])
    assert.deepEqual(t.fields,matches[j].fields)
    assert.equal(t.selected,t.stage==='deploy'?'staged':'shared')
    for(const [arm,r]of Object.entries(t.variants)){
      assert.equal(r.hash,matches[j].results[arm].hash)
      assert.equal(r.win,matches[j].results[arm].win)
    }
  }
  const items=rows.map(describe),boundaries=cuts(items)
  const forward=summary(items.filter(t=>t.index>=8),boundaries)
  assert.deepEqual(forward.paired,holdout.stats.all.selected)
  assert.equal(groups(past.rows.concat(items)).length,120)
  const result={revision,parent,replay:digest(link),selection:plan.selection,hash:digest(items),
    boundaries,prior:past.shared,legacy:metrics(past.rows.concat(items),'shared','base'),
    fit:summary(items.filter(t=>t.index<8),boundaries),forward,combined:summary(items,boundaries)}
  const locked=verify||existsSync(join(dir,'summary.json'))
  write(dir,'items',items,locked)
  write(dir,'summary',result,locked)
  const {legacy,combined}=result
  console.log(JSON.stringify({dir,legacy,forward:forward.paired,combined:combined.paired}))
  return result
}
if(import.meta.main)report(process.argv.includes('--verify'))
