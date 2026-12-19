// Retrospective diagnostics only. Reapply the archived commands exactly,
// including inactive seats and remnant turns. Never invoke an AI player.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {home,groups,source,metrics,pick} from './mistvale-evolution-circuit-duel-fit.mjs'

export const parent='15308469a915b5cbc24abe17b3bf670016527f135bfd006cf01110131f0694b2'
export const folder=join(home,parent)
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['circuit-duel-fit','council-games','council-response','routing-games',
    'runtime','known-forts','rescue'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(folder,'replay',revision)
const loadFile=name=>read(join(folder,name+'.json'))
const count=(a,f)=>a.filter(f).length
export function archive(){
  const {key}=loadFile('seal'),plan=loadFile('plan'),train=loadFile('rows'),test=loadFile('forward-rows')
  const summary=loadFile('forward-summary'),records=loadFile('forward-records')
  assert.equal(key,parent)
  assert.equal(key,digest(plan))
  assert.equal(key,summary.key)
  assert.equal(digest(train),plan.receipt.subset)
  assert.equal(digest(test),summary.rows)
  assert.equal(digest(records),summary.records)
  assert.equal(groups([...train,...test]).length,72)
  return {plan,records,summary,train,test}
}
// Keep full-map summaries out of fit and all visible inputs. These terrain
// percentages are strictly post-game labels even for matches with fog.
export function topography(map){
  const cells=map.tiles.flatMap(r=>Array.from(r)),share=chars=>count(cells,t=>chars.includes(t))/cells.length
  return {w:map.w,h:map.h,blocked:share('wm'),water:share('w'),high:share('h'),
    forest:share('f'),crossing:share('bc'),landCover:share('fh')}
}
export function duel(M,{row},data){
  const {seat,config,terrain,split,rival}=row
  assert.deepEqual([config.sides,split,rival],[2,'search','v1312'])
  assert.equal(traceHash(data.trace),data.hash)
  assert.equal(data.terrain,terrain)
  const game=open(config),s=game.s
  let remnant=false
  const losses=[0,0],deaths=[],attacks=[]
  try{
    const map=M.mapOf(game.view()),world=topography(map)
    assert.equal(s.rng=s.rng>>>0,data.combat)
    assert.equal(digest(map.tiles),terrain)
    for(const [offset,[actor,round,a]] of data.trace.entries()){
      assert.equal(actor,game.side)
      assert.equal(round,s.round)
      assert.equal(s.phase,'playing')
      if(!remnant&&!s.units.some(u=>!u.side&&u.type==='leader')){
        remnant=true
        game.remnantTurns[actor]++
      }
      const units=s.units.slice(),before=units.map(t=>t.side)
      const direct=a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'
      const foes=direct?units.filter(t=>t.side===1&&t.hp>0&&!t.guard):null
      const events=game.act(a)
      if(direct){
        const victim=foes.find(t=>t.id===a.target)??foes.find(t=>events?.some(e=>
          e.id===a.id&&e.target===t.id&&['skill','strike'].includes(e.kind)))
        if(victim)attacks.push({offset,round,own:actor===seat,kind:a.kind,id:a.id,
          target:victim.id,type:victim.type})
      }
      // The engine removes a defeated army wholesale after a leader dies.
      // Count only actual deaths, never units removed by this rule.
      if(units.some(u=>!u.hp)){
        const ledger=game.result().losses
        for(const [n,u] of units.entries())if(!u.hp){
          const id=(actor+before[n])%2
          if(losses[id]>=ledger[id])continue
          losses[id]++
          deaths.push({offset,round,own:id===seat,actor:actor===seat,kind:a.kind,id:u.id,type:u.type})
        }
        assert.deepEqual(losses,ledger)
      }
      if(a.kind==='end'||actor!==game.side)remnant=false
    }
    const result=game.result()
    assert.deepEqual(result,data.result)
    assert.deepEqual(losses,result.losses)
    const own=deaths.find(t=>t.own),foe=deaths.find(t=>!t.own),contact=attacks[0]??null
    const window=contact?deaths.filter(t=>t.round>=contact.round&&t.round<contact.round+3):[]
    return {world,summary:{hash:data.hash,win:result.winner===seat,rounds:result.rounds,
      own:own??null,foe:foe??null,contact,
      firstStrike:attacks.find(t=>t.own)??null,firstIncoming:attacks.find(t=>!t.own)??null,
      earlyOut:count(window,t=>t.own),earlyIn:count(window,t=>!t.own),
      ownLoss:result.losses[seat],foeLoss:result.losses[1-seat],
      end:result.reason,first:deaths[0]??null,actions:data.trace.length}}
  }finally{game.dispose()}
}
export function past(){
  const books=[],rows=[]
  for(let index=0;index<4;index++){
    const {book}=readPanel('search',index)
    books.push(book.hash)
    for(const t of book.rows.filter(t=>t.players===2)){
      const {terrain,players,i,seat,mode,menu}=t
      rows.push({terrain,players,index,i,seat,mode,menu:menu?.kind??null,
        picks:{},wins:{base:+t.base.win,shared:+t.shared.win}})
    }
  }
  return {books,rows,shared:metrics(rows,'shared','base')}
}
function collect(M,get,task,record,model){
  const {t}=task
  const source=get(t),{proof,env}=source,{config}=proof.row
  const {row:route,data:raw}=load(env,source.task)
  const staged=packed(t.file),response=packed(task.file)
  assert.equal(staged.link,digest([t.key,proof,staged.data,staged.log]))
  assert.equal(response.link,digest([task.key,staged.link,response.decisions,response.data]))
  assert.equal(response.parent,staged.link)
  assert.equal(record.link,response.link)
  const actual={base:raw.base,shared:raw.shared??raw.base,staged:staged.data,response:response.data??staged.data}
  const {i,index,seat,players,terrain,mode,rule,stage,round,fields,link}=record
  assert.deepEqual([i,index,seat,players,terrain,mode,rule],
    [t.i,t.index,t.seat,t.players,proof.row.terrain,config.mode,config.victory])
  const cache=new Map(),variants={}
  let world
  for(const [k,data] of Object.entries(actual)){
    const ref=record.results[k]
    assert.equal(data.hash,ref.hash)
    assert.equal(data.combat,raw.base.combat)
    assert.equal(data.terrain,terrain)
    assert.equal(traceHash(data.trace),ref.hash)
    if(!cache.has(data.hash))cache.set(data.hash,duel(M,proof,data))
    const replay=cache.get(data.hash),r=replay.summary
    assert.deepEqual([r.win,r.rounds,r.actions,r.ownLoss],[ref.win,ref.rounds,ref.actions,ref.losses])
    world??=replay.world
    assert.deepEqual(world,replay.world)
    variants[k]=r
  }
  const selected=pick(model,fields)
  assert.ok(selected==='shared'||selected==='staged')
  return {i,index,seat,players,terrain,mode,rule,stage,round,fields,link,world,
    selected,size:config.size,fog:config.fog,wealth:config.richness,
    menu:route.menu?.kind??null,unique:cache.size,variants}
}
export function run({verify=false}={}){
  const {plan,summary,train,test}=archive()
  const locked=verify||existsSync(join(dir,'summary.json'))
  const previous=past(),jobs=[source(plan.fitBlocks),...plan.holdBlocks.map(k=>source([k]))]
  assert.deepEqual(jobs.map(t=>t.receipt),[plan.receipt,...summary.receipts])
  const all=jobs.flatMap(t=>t.rows)
  assert.deepEqual(all,train.concat(test))
  assert.equal(groups(previous.rows.concat(all)).length,120)
  const M=runtime(),undo=installKnownForts(M),get=input()
  const rows=[]
  try{
    for(const db of jobs.map(t=>t.db)){
      for(const task of db.tasks.filter(t=>t.t.players===2)){
        const record=all[rows.length]
        const name=record.i+'-'+record.seat,file=join(dir,'seats',name+'.json')
        if(!verify&&existsSync(file)){
          const {item,hash}=read(file)
          assert.equal(item.link,record.link)
          assert.equal(hash,digest(item))
          rows.push(item)
        }else{
          const item=collect(M,get,task,record,plan.candidates[plan.selection])
          write(join(dir,'seats'),name,{item,hash:digest(item)},locked)
          rows.push(item)
        }
        if(rows.length%24===0)console.log('checked',rows.length)
      }
    }
    assert.equal(rows.length,144)
    const result={revision,parent,prior:digest(previous),forward:digest(summary),rows:digest(rows),
      distinctReplays:rows.reduce((n,t)=>n+t.unique,0),seats:rows.length}
    write(dir,'prior',previous,locked)
    write(dir,'rows',rows,locked)
    write(dir,'summary',result,locked)
    console.log(JSON.stringify({dir,...result}))
    return {rows,result,previous}
  }finally{undo()}
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'}}}).values)
