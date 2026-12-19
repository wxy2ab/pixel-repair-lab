import {test} from 'node:test'
import assert from 'node:assert/strict'
import {arms} from '../scripts/mistvale-evolution-relay-policy.mjs'
import {pick,context} from '../scripts/mistvale-evolution-portfolio-policy.mjs'
import {fit,plan,paired} from '../scripts/mistvale-evolution-portfolio-select.mjs'
import {update} from '../scripts/mistvale-evolution-portfolio-search.mjs'

function event(mode='line',other=1){
  const ballots=Object.fromEntries(arms.map((k,i)=>[k,i>=1?other:0]))
  return {mode,role:'town',ballots,choice:0}
}
const game={id:'1-0',combat:10,actions:10,hash:'a',link:'prior',win:false,share:0,alive:false,
  attacks:1,turns:2,exchanges:1,program:{base:'base'},events:[event(),event('pressure')]}
const config={sides:2,size:3}
const one=()=>({id:game.id,proof:{row:{config},hash:'root'},origin:'original',row:[game]})
const spec={program:game.program,patches:{[context(event())]:'shared'},support:'off'}
test('context patches rely on expert agreement, never absolute action numbers',()=>{
  assert.equal(context(event()),context(event('line',6)))
  assert.equal(pick(spec,event('line',6)),6)
  const e=event()
  e.ballots[arms.at(-1)]=5
  assert.equal(pick(spec,e),0)
  assert.equal(pick(spec,event('pressure')),0)
  assert.throws(()=>context({...e,ballots:{}}))
})
test('paired round is deterministic, retries all failures and avoids repeated ballots',()=>{
  const item=one()
  const model=fit([item])
  const pair=paired(item,model,0)
  assert.deepEqual(pair,paired(item,model,0))
  assert.deepEqual(pair.map(t=>t.operator),['focus','patch'])
  assert.equal(item.row.length,1)
  const first=pair[1]
  item.row.push({...game,spec:first.spec,link:'second',hash:'b',operator:'patch',refine:false,
    events:game.events.map(e=>({...e,choice:pick(first.spec,e)}))})
  const next=paired(item,fit([item]),0)
  assert.notDeepEqual(next[1].spec,first.spec)
  assert.equal(plan(item,model,1,0)[0].operator,'buff')
  assert.equal(fit([item]).history.patch.games,1)
})
test('simultaneous wins are siblings, later strict gains have a real prior',()=>{
  const item=one()
  const model=fit([item])
  const pair=paired(item,model,0).map(t=>({...t,i:0,prior:'prior',parentLink:'prior'}))
  const games=pair.map(({spec},i)=>({...game,spec,program:spec.program,win:true,
    events:game.events.map(e=>({...e,choice:pick(spec,e)})),
    hash:'win-'+i,link:'link-'+i,rounds:7-i,losses:2}))
  const {changed}=update([item],pair,games)
  assert.equal(changed.length,1)
  assert.equal(changed[0].link,'link-1')
  assert.equal(changed[0].wasWin,false)
  assert.equal(paired(item,model,0),null)
  const next={...pair[1],parent:2,parentLink:'link-1',prior:'link-1',refine:true}
  const improved={...games[1],hash:'later',link:'later',losses:1}
  const again=update([item],[next],[improved])
  assert.equal(again.changed[0].wasWin,true)
  assert.equal(again.changed[0].previous,'link-1')
  const tied={...next,parent:3,prior:'later',parentLink:'later'}
  assert.equal(update([item],[tied],[improved]).changed.length,0)
  assert.equal(update([item],[tied],[{...improved,win:false,rounds:1}]).changed.length,0)
  assert.throws(()=>update([item],[tied],[{...improved,combat:11}]))
})
test('a no-cast replay cannot silently change commands',()=>{
  const item=one()
  const [proposal]=plan(item,fit([item]),1,0)
  const move={...proposal,i:0,parentLink:'prior',prior:'prior'}
  const t={...game,spec:move.spec,link:'second',casts:0}
  assert.throws(()=>update([item],[move],[{...t,hash:'wrong'}]))
  assert.equal(update([item],[move],[t]).trials[0].duplicate,true)
  assert.notEqual(plan(item,fit([item]),1,0)[0].operator,'buff')
})
