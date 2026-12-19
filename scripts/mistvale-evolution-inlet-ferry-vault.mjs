// The pilot is a rescue set. Store executable wins, losses and nondominated
// alternatives, separately from all estimates of live policy strength.
import assert from 'node:assert/strict'
import {basename,join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {get,home,save,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as prior} from './mistvale-evolution-inlet-crown-revisit.mjs'
import {root as advances} from './mistvale-evolution-inlet-ferry-search.mjs'
import {root as fog} from './mistvale-evolution-inlet-ferry-fog.mjs'
import {root as gear} from './mistvale-evolution-inlet-ferry-economy.mjs'
import {root as sprint} from './mistvale-evolution-inlet-ferry-economy-sprint.mjs'
import {root as raid} from './mistvale-evolution-inlet-ferry-raid-trial.mjs'
import {root as flank} from './mistvale-evolution-inlet-ferry-raid-flank-trial.mjs'
import {root as horse} from './mistvale-evolution-inlet-ferry-raid-horse-trial.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ferry-vault.mjs')])
export const root=join(home,'ferry-vault',revision)
const eq=assert.deepEqual
export const sets={gear,sprint,raid,flank,horse,fog,advances}
function labels(dir,key){
  const n=dir===gear?16:dir===sprint?32:0
  const a=get(dir,n?'summary-'+n:'summary')
  eq(a.key,key)
  if(n){
    let chain=key
    const rows=[]
    for(let j=1;j<=n;j++){
      const t=get(dir,'item-'+j)
      eq([t.key,t.chain,t.n],[key,chain,j])
      rows.push(t)
      chain=digest(t)
    }
    eq([chain,n],[a.chain,a.n])
    return rows
  }
  if(a.rows){
    a.rows.forEach((t,j)=>eq(t,get(dir,'case-'+j)))
    return a.rows
  }
  const rows=Array.from({length:a.n},(_,j)=>get(dir,'case-'+(j+1)))
  eq(digest(rows),a.hash)
  return rows
}
function verify(M,ctx,dir,key,t){
  const {map,base,link}=ctx,{i,seat,y}=t,name=t.name??t.arm
  eq([map.i,seat],[i,1])
  let item
  if(t.seal){
    const f=join(dir,'forks',[i,seat,name].join('-')+'.json.gz')
    item=packed(f)
    const request=digest([key,i,map.terrain,link,seat,name,t.spec,t.offset])
    eq([item.request,item.seal],[request,t.seal])
    eq(t.seal,digest([request,item.one,item.receipt]))
    eq(t.b,terminal(base,seat))
    if(y.win){
      const full=verified(dir,key,map,seat,name)
      eq([full.link,digest(full.one)],[t.full,digest(item.one)])
    }
  }else{
    item=verified(t.parent?join(dir,String(i)):dir,key,map,seat,name)
    eq(item.link,t.link)
    if(t.parent)eq(t.parent,link)
  }
  const {one,receipt}=item
  eq([one.data.combat,one.data.terrain,one.data.repairs],[base.combat,map.terrain,[]])
  eq(terminal(one.data,seat),y)
  eq(check(M,map,one,seat),receipt)
  return {i,seat,name,y,link:t.link??t.full??t.seal}
}
export function frontier(items){
  const distinct=[...new Map(items.map(r=>[r.y.hash,r])).values()]
  const wins=distinct.filter(t=>t.y.win)
  const keep=wins.filter(t=>!wins.some(w=>strict(t.y,w.y)))
    .sort((a,b)=>a.y.losses-b.y.losses||a.y.rounds-b.y.rounds||a.y.actions-b.y.actions)
  return {total:items.length,unique:distinct.length,wins:wins.length,keep}
}
export async function run(mode){
  assert.ok(['follow','run','verify'].includes(mode))
  const verifyOnly=mode==='verify',unlock=verifyOnly?()=>{}:lock(root)
  let undo
  try{
    console.log(root)
    while(!existsSync(join(advances,'summary.json'))){
      assert.ok(mode==='follow'&&alive(advances),'Resume ferry-search')
      if(existsSync(join(root,'STOP')))return
      await sleep(5000)
    }
    const prev=get(prior,'rows'),seal=get(prior,'summary')
    eq(digest(prev),seal.rows)
    const refs=new Map(prev.filter(t=>!t.best.win).map(t=>[t.i,context(t.i,t.seat)]))
    eq([prev.length,refs.size],[32,4])
    const plan={revision,split:'search',prior:digest(seal),sources:{}},records=[]
    const M=native()
    undo=installKnownForts(M)
    for(const [family,dir] of Object.entries(sets)){
      const config=get(dir,'plan'),key=digest(config)
      eq([config.revision,config.split],[basename(dir),'search'])
      plan.sources[family]={revision:config.revision,key}
      for(const [j,t] of labels(dir,key).entries()){
        const ref=refs.get(t.i)
        const row=verify(M,ref,dir,key,t)
        records.push({family,j,...row})
      }
      console.log(family,records.length)
    }
    const rescued=[],rows=prev.map(t=>{
      if(t.best.win)return {i:t.i,seat:t.seat,y:t.best,link:t.link}
      eq(t.start.link,refs.get(t.i).link)
      const f=frontier(records.filter(r=>r.i===t.i&&r.seat===t.seat))
      assert.ok(f.keep.length>0)
      rescued.push({i:t.i,seat:t.seat,base:t.start.y,...f})
      return f.keep[0]
    })
    eq(new Set(rows.map(t=>t.i)).size,16)
    assert.ok(rows.every(t=>t.y.win))
    const summary={key:digest(plan),before:seal.stats.after,after:rows.length,
      records:digest(records),rows:digest(rows),count:records.length,rescued}
    save(root,'plan',plan,verifyOnly)
    save(root,'records',records,verifyOnly)
    save(root,'rows',rows,verifyOnly)
    save(root,'summary',summary,verifyOnly)
    console.log('verified',summary.count,summary.before,summary.after)
  }finally{undo?.();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
