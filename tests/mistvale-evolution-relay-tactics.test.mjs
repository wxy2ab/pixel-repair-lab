import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {styles,tactics} from '../scripts/mistvale-evolution-relay-tactics.mjs'

// Menu fixtures only. No engine, archived game, map, or candidate weights.
const context={turn:1,sides:3,troops:10,foes:12}
const command=(name,x,a)=>({name,x,plan:{actions:[a]}})
function axes(fronts,patch={}){
  const x={...context,...patch}
  return [{name:'keep',x},...fronts.flatMap((front,i)=>[1,3].map(span=>({
    name:i?'redirect':'concentrate',
    x:{...x,visible:1,near:12,guarded:3,region:2,ready:5,focus:i+1,
      alternatives:fronts.length,...front,span}
  })))]
}
function shots(offers,patch={},id=8,target=19){
  const x={...context,...patch}
  return [command('keep',x,{kind:'attack',id,target,attack:0}),...offers.map(([victim,data])=>{
    const a={kind:'attack',id,target:victim,attack:1}
    return command(data.lord?'leader':'retarget',{...x,loss:0,kill:.2,pressure:.5,
      gain:0,hero:0,lord:0,ownLeader:0,taken:0,dealt:10,...data},a)
  })]
}
const axis=(choose,fronts,patch)=>choose('edit-axis',axes(fronts,patch),0)

test('Contrasting styles launch, hold, counter and attack a weak flank from the same offers',()=>{
  const launch=[{visible:0,ready:3,region:0,near:25,guarded:0}]
  const fronts=[{near:7,guarded:6,region:5},{near:14,guarded:2,region:0},
    {near:10,guarded:5,region:8}]
  const decisions=Object.fromEntries(styles.map(style=>[style,
    [axis(tactics(style),launch),axis(tactics(style),fronts)]]))
  assert.deepEqual(decisions,{
    spearhead:[2,1],bastion:[0,1],flank:[2,4],attrition:[0,5],pursuit:[1,1]
  })
  assert.throws(()=>tactics('unknown'),/Unknown/)
  // Do not send a contingent into unknown territory after recent contact.
  const pursue=tactics('pursuit')
  pursue('edit-strike',shots([[27,{gain:2}]]))
  assert.equal(axis(pursue,launch,{turn:2}),0)
  assert.equal(axis(pursue,launch,{turn:4}),1)
})

test('Break a stalled advance but stay on a closing front regardless of the seat labels',()=>{
  for(const [a,b] of [[1,2],[2,1]]){
    const front=near=>[{focus:a,near},{focus:b,near:15}]
    const stuck=tactics('spearhead'),moving=tactics('spearhead')
    for(const choose of [stuck,moving])assert.equal(axis(choose,front(12)),2)
    assert.equal(axis(stuck,front(12),{turn:4}),4)
    assert.equal(axis(moving,front(10),{turn:4}),2)
    assert.equal(axis(stuck,front(12),{turn:10}),2,'A long gap expires old commitments')
  }
})

test('Net army contraction or leader contact pauses distant sorties without hiding a nearby endgame',()=>{
  const choose=tactics('flank')
  assert.equal(axis(choose,[{}]),2)
  assert.equal(axis(choose,[{}],{turn:2,troops:7}),0)
  assert.equal(axis(choose,[{}],{turn:3,troops:7}),0)
  assert.equal(axis(choose,[{}],{turn:4,troops:7}),2)
  const hazard=shots([[27,{gain:42,ownLeader:1,loss:.01}],[23,{gain:5,ownLeader:1,taken:2}]],
    {turn:4,troops:7})
  assert.equal(choose('edit-strike',hazard),null)
  assert.equal(axis(choose,[{}],{turn:5,troops:7}),0)
  assert.equal(axis(choose,[{ready:1,near:2,guarded:1,region:1}],{turn:5,troops:7}),1)
  assert.equal(axis(tactics('spearhead'),[{}],{foes:30,sides:4}),2)
  assert.equal(axis(tactics('spearhead'),[{}],{foes:30,sides:2}),0)
})

test('Exchange styles distinguish a costly finish, ordinary cleanup, leader pressure and a safer technique',()=>{
  const options=shots([
    [24,{lord:1,hero:1,gain:-9,pressure:.42,loss:.05}],
    [23,{gain:1,kill:.86}],
    [21,{gain:45,kill:.95,loss:.6}]
  ])
  assert.equal(tactics('spearhead')('edit-strike',options),1)
  assert.equal(tactics('bastion')('edit-strike',options),2)
  assert.equal(tactics('attrition')('edit-strike',options),2)
  options[1].x.loss=.36
  options[1].x.kill=.8
  assert.equal(tactics('pursuit')('edit-strike',options),1)
  assert.equal(tactics('spearhead')('edit-strike',options),2)
  const improve=shots([[19,{gain:-1,lord:1,kill:.97}],[19,{gain:6,ownLeader:1}]])
  improve[2].plan.actions[0]={kind:'skill',id:8,target:19,skill:'flame'}
  for(const style of styles)assert.equal(tactics(style)('edit-strike',improve),2)
})

test('Focus fire rechecks a visible target, never selecting another actor or persisting its ID next turn',()=>{
  const choose=tactics('attrition'),shot=(turn,id)=>shots([[7,{gain:-4}]],{turn},id)
  assert.equal(choose('edit-strike',shots([[7,{gain:3}]])),1)
  assert.equal(choose('edit-strike',shot(1,9)),1)
  assert.equal(tactics('attrition')('edit-strike',shot(1,9)),null)
  assert.equal(choose('edit-strike',shot(2,10)),null)
  const wrong=shots([[7,{gain:100}]])
  wrong[1].plan.actions[0].id=99
  assert.equal(choose('edit-strike',wrong),null)
})

test('A portable selector declines economic orders and does not mutate menus or inspect hidden metadata',()=>{
  const portable=runInNewContext('('+tactics.toString()+')')
  for(const style of styles){
    const choose=portable(style)
    const menu=axes([{near:3,guarded:1}])
    for(const item of menu){
      for(const k of ['seed','rng','terrain','seat','trace','outcome'])
        Object.defineProperty(item.x,k,{get(){throw Error('Unexpected metadata')}})
      Object.freeze(item.x)
      Object.freeze(item)
    }
    Object.freeze(menu)
    for(const role of ['army','hireHero','capital','upgrade','bond','levelHero','build'])
      assert.equal(choose('edit-'+role,menu,0),null)
    assert.equal(choose('edit-axis',menu,0),1)
    assert.equal(choose('edit-axis',[],0),null)
    assert.equal(choose('edit-axis',[menu[0]],0),null)
  }
})
