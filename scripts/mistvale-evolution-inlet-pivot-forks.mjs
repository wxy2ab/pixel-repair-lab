// Iterate the old frontier. Change the economic opening and then
// independently decide whether / how to change recruitment on turn 5.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,grid,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {read as library} from './mistvale-evolution-inlet-prospect-index.mjs'
import {combine} from './mistvale-evolution-inlet-contact-index.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {controller} from './mistvale-evolution-inlet-roster.mjs'
import {root as fit,read} from './mistvale-evolution-inlet-pivot-fit.mjs'
import {inspect} from './mistvale-evolution-inlet-pivot-view.mjs'
import {dot,draft} from './mistvale-evolution-inlet-pivot-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-pivot-forks.mjs')])
export const root=join(home,'pivot-forks',revision)
export const snapshot='0a048dccfad80769a4940e6503128ac2c1e6dab174b1dbfb5c5ffd6138135e1e'
const tails=['guild','line','base']
const keyOf=t=>t.i+'/'+t.seat
const group=t=>t.rule+'/limited/'+t.invest.players
const vector=(t,e)=>draft(t.rule,t.race,t.invest,e)
const weights=(model,t)=>model[t.results.base.win?'keep':'miss']
export function blend(group,arm,next){
  return (...args)=>{
    const start=controller(group,arm,{})(...args),end=controller(group,next,{})(...args)
    return v=>v.round<5?start(v):end(v)
  }
}
function interleave(rows,by){
  const bins=[...Map.groupBy(rows,by).values()]
  return Array.from({length:Math.max(...bins.map(b=>b.length))},(_,j)=>bins.map(b=>b[j]).filter(Boolean)).flat()
}
export function schedule(rows,records,model){
  const ordered=interleave(rows.slice().sort((a,b)=>a.results.base.actions-b.results.base.actions),group)
  const jobs=interleave(ordered,t=>!!records.get(keyOf(t)).frontier.length).map(t=>{
    const prev=records.get(keyOf(t)),w=weights(model,t),v=vector(t,t.enlist)
    for(const [label,y] of Object.entries(t.results))
      assert.ok(prev.attempts.some(r=>r.label===label&&r.hash===y.hash))
    const prefixes=dot(w[2],v)>=dot(w[3],v)?['caravan','foundry']:['foundry','caravan']
    return {i:t.i,seat:t.seat,mode:prev.frontier.length?'polish':'rescue',prefixes}
  })
  return [0,1].flatMap(pass=>jobs.map(({prefixes,...t})=>({...t,pass,arm:prefixes[pass]})))
}
function stage(t,arm){
  const stamp=get(grid,'batch-'+t.index),dir=join(grid,String(t.index),stamp.grid)
  const plan=get(dir,'plan'),rows=get(dir,'rows'),j=rows.findIndex(a=>keyOf(a)===keyOf(t))
  const map=plan.maps.find(m=>m.i===t.i),item=artifact({plan,dir,grid:stamp.grid},j,arm)
  assert.deepEqual([digest(plan),digest(rows),map.terrain,rows[j].group,item.link,terminal(item.one.data,t.seat)],
    [stamp.grid,stamp.hash,t.terrain,group(t),rows[j].links[arm],t.results[arm]])
  return {map,item}
}
function observe(M,mask,t,map,data,offset){
  const game=open(map.config)
  try{
    assert.equal(game.s.rng>>>0,data.combat)
    for(const [s,r,a] of data.trace.slice(0,offset)){
      assert.deepEqual([game.side,game.s.round],[s,r])
      assert.ok(game.act(a))
    }
    assert.deepEqual([game.side,game.s.round],[t.seat,5])
    const live=game.view()
    live.config.seed=0
    return mask.wrap(v=>({next:()=>inspect(M,v)}))(live).next(live)
  }finally{game.dispose()}
}
const round=x=>Number(x.toFixed(7))
export function rank(prior,history){
  const scores=tails.map((k,i)=>{
    const past=history[k]??{count:0,total:0}
    return {arm:k,value:round((past.total+8*prior[i])/(past.count+8))}
  })
  return scores.sort((a,b)=>b.value-a.value)
}
const front=r=>r.traces.filter(t=>r.frontier.includes(t.hash))
export function assess(old,y){
  const fresh=!old.traces.some(z=>z.hash===y.hash)
  const prior=front(old)
  const better=fresh&&y.win&&(!prior.length||prior.some(z=>improves(z,y)))
  return {fresh,better,reward:Number(better)-.1*Number(!fresh)-.08*Number(y.timeout)}
}
export function run(last,verify=false,again=false){
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const {rows,seal}=read(),search=get(fit,'search')
    assert.equal(digest(search),get(fit,'summary').search)
    const old=new Map(library(snapshot).map(t=>[keyOf(t),t])),source=new Map(rows.map(t=>[keyOf(t),t]))
    const jobs=schedule(rows,old,search)
    assert.equal(jobs.filter(t=>t.mode==='rescue').length,1370)
    assert.ok(Number.isSafeInteger(last)&&last>0&&last<=jobs.length)
    const plan={revision,snapshot,source:digest(seal),model:digest(search),split:'search',usage:'offline-only',jobs}
    save(root,'plan',plan,verify)
    console.log(root)
    let chain=digest(plan)
    const seen=new Set(),history={},totals={visits:0,skipped:0,trials:0,newTraces:0,won:0,rescued:0,
      polished:0,added:0,first:0,byTail:{guild:0,line:0,base:0}}
    for(let n=1;n<=last;n++){
      const name='visit-'+n,dir=join(root,'job-'+n),job=jobs[n-1]
      const check=verify||existsSync(join(root,name+'.json'))
      const {arm,seat,mode}=job,id=keyOf(job),t=source.get(id),previous=old.get(id)
      const {map,item}=stage(t,arm),data=item.one.data
      const cut=data.trace.findIndex(([s,r])=>s===seat&&r===5)
      const prefix=cut<0?null:digest(data.trace.slice(0,cut)),ref=id+'/'+prefix
      // Same input, same controllers. Reusing the existing result is
      // sufficient here and must not create an extra training example.
      const reason=cut<0?'no-turn-five':prefix===t.enlist.prefix?'original':seen.has(ref)?'repeat':null
      seen.add(ref)
      const bucket=[mode,group(t),arm].join('/'),past=history[bucket]??={}
      const snap=reason?null:observe(M,mask,t,map,data,cut)
      const prior=snap?weights(search,t).slice(0,2).map(w=>dot(w,vector(t,snap))):[0,0]
      const order=reason?[]:rank([...prior,.04],past)
      const meta={chain,job,split:plan.split,previous:digest(previous),link:item.link,prefix,cut,reason,snap,order}
      save(dir,'plan',meta,check)
      const key=digest(meta),more=[],marks=[]
      for(const {arm:label} of order){
        const driver=blend(group(t),arm,label)
        const replay=()=>runOne(M,mask,map,seat,label,dir,key,driver,true,true)
        const {one,link}=runOne(M,mask,map,seat,label,dir,key,driver,check,again)
        assert.deepEqual([one.data.combat,digest(one.data.trace.slice(0,cut)),...one.data.trace[cut].slice(0,2)],
          [data.combat,prefix,seat,5])
        if(snap?.preview[label])assert.deepEqual(one.data.trace[cut][2],snap.preview[label])
        const y=terminal(one.data,seat)
        if(y.win&&!check&&!again)assert.equal(replay().link,link)
        const mark=assess(previous,y)
        marks.push({label,link,y,...mark})
        more.push({stream:'pivot-forks',page:name,label,link,y})
      }
      const next=combine(previous,more)
      save(dir,'record',next,check)
      old.set(id,next)
      totals.visits++
      totals.skipped+=Number(!!reason)
      totals.trials+=marks.length
      totals.newTraces+=next.traces.length-previous.traces.length
      totals.added+=next.frontier.filter(h=>!previous.frontier.includes(h)).length
      totals.won+=marks.filter(m=>m.y.win).length
      totals.rescued+=Number(!previous.frontier.length&&next.frontier.length>0)
      totals.polished+=Number(!!previous.frontier.length&&marks.some(m=>m.better))
      totals.first+=Number(!!marks[0]?.better)
      for(const m of marks){
        const h=past[m.label]??={count:0,total:0}
        h.count++
        h.total=round(h.total+m.reward)
        totals.byTail[m.label]+=Number(m.better)
      }
      const page={chain,key,job,marks,record:digest(next),totals}
      save(root,name,page,check)
      chain=digest(page)
      if(!check||n===last)console.log(JSON.stringify({n,job,reason,totals,chain}))
    }
    if(last===jobs.length)save(root,'summary',{chain,totals,history},verify)
    return {chain,totals,history}
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??3888),process.argv.includes('--verify'),process.argv.includes('--again'))
