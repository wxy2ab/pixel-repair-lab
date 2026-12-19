import assert from 'node:assert/strict'
import test from 'node:test'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {examples,fit} from '../scripts/mistvale-evolution-fit.mjs'

const plan=name=>({name,x:{['choice_'+name]:1,parentValue:0}})
const direct=plan('direct'),buff=plan('buff'),debuff=plan('debuff')
const outcome=(hash,score)=>({hash,score,win:score>.7})
function route(){
  const row={config:{seed:71},seat:1,root:outcome('root',-.85),trials:[],best:-1}
  function add(at,choice,a,b,score){
    const parent=row.best,prev=row.trials[parent]?.after??row.root
    const after=outcome('result'+at+'/'+choice,score)
    const gain=Math.round((score-prev.score)*1e7)/1e7
    const trial={at,choice,kind:'assist',prefix:'p'+at,a,b,parent,before:prev.score,after,
      gain,accepted:gain>0,changed:true}
    if(trial.accepted)row.best=row.trials.length
    row.trials.push(trial)
    return trial
  }
  return {row,add}
}

test('Rewinding drops later edits and repeated decisions compare to the first natural action',()=>{
  const {row,add}=route()
  const first=add(5,1,buff,direct,.8)
  add(3,1,buff,direct,-.5)
  add(8,2,debuff,direct,.9)
  add(7,1,buff,direct,.85)
  const same=add(5,2,debuff,buff,.75)
  const saved=structuredClone(row)
  const samples=examples([row])
  assert.deepEqual(samples.map(r=>r.gain),[1.65,.35,.1,.05,1.6])
  assert.deepEqual(samples.map(r=>r.swing),[1,0,0,0,1])
  assert.deepEqual(samples.map(r=>r.rooted),[true,true,false,false,true])
  assert.deepEqual(samples[4].b,direct.x)
  assert.deepEqual(row,saved)
  Object.assign(same,{natural:direct,naturalIndex:0,default:direct,baseline:row.root,effect:1.6})
  assert.deepEqual(examples([row]),samples)
  same.baseline=first.after
  assert.throws(()=>examples([row]))
  same.baseline=row.root
  same.effect=same.gain
  assert.throws(()=>examples([row]))
})

test('Probe duplicates use the natural prefix, preserving siblings and seat rotations',()=>{
  const main=route(),probe=route()
  main.add(9,1,buff,direct,.8)
  main.add(2,1,buff,direct,-.5)
  const duplicate=probe.add(2,1,buff,direct,-.5)
  probe.add(2,2,debuff,direct,-.6)
  const rows=[main.row,probe.row]
  assert.equal(examples(rows).length,3)
  assert.equal(examples([...rows,{...probe.row,seat:0}]).length,5)
  duplicate.after.score=-.4
  duplicate.gain=.45
  assert.throws(()=>examples(rows))
  duplicate.parent=7
  assert.throws(()=>examples([probe.row]))
})

const samples=(n,gain=1)=>Array.from({length:n},(_,seed)=>({
  seed,kind:'assist',a:buff.x,b:direct.x,gain
}))
const pick=model=>M.v13AutoPick('assist',[direct,buff],model)

test('A supported action prior compiles to the existing offline player and preserves extra weights',()=>{
  const champion={...empty(),program:{hire:3},heads:{opening:{trees:[0],margin:.02}}}
  const snapshot=structuredClone(champion)
  const result=fit(3,[samples(48)],champion,'strict')
  assert.deepEqual(champion,snapshot)
  assert.deepEqual(result.model.program,champion.program)
  assert.deepEqual(result.model.heads.opening,champion.heads.opening)
  assert.equal(result.stats.assist.family,'prior')
  assert.equal(result.examples,48)
  assert.equal(pick(JSON.parse(JSON.stringify(result.model))),1)
  assert.doesNotMatch(JSON.stringify(result.model),/seed|rooted|winner|swing|hash/)
  assert.deepEqual(fit(3,[samples(48)],champion,'strict'),result)
  assert.throws(()=>fit(3,[samples(48)],champion,'unknown'),/profile/)
})

test('Negative, unsupported and already edited trajectories leave the champion intact',()=>{
  const champion={...empty(),heads:{assist:{trees:[0],margin:.01}}}
  const unchanged=rows=>{
    const {model,stats}=fit(1,[rows],champion)
    assert.deepEqual(model.heads,champion.heads)
    assert.equal(stats.assist.updated,false)
  }
  unchanged(samples(48,-1))
  unchanged(samples(48,0))
  unchanged(samples(48).map(r=>({...r,rooted:false})))
  unchanged(samples(48).map(r=>({...r,seed:r.seed%2})))
  assert.equal(pick(fit(1,[samples(16)],champion).model),1)
  assert.equal(pick(fit(1,[samples(16)],champion,'strict').model),0)
})

test('An already promoted nonzero choice can revert to the measured default',()=>{
  const champion=fit(1,[samples(48)]).model
  const data=samples(48).map(r=>({...r,a:direct.x,b:buff.x,choice:0,original:direct.x,naturalIndex:1}))
  assert.equal(pick(champion),1)
  const updated=fit(2,[data],champion)
  assert.equal(updated.stats.assist.updated,true)
  assert.equal(pick(updated.model),0)
  const {row,add}=route()
  const t=add(2,0,direct,buff,.8)
  Object.assign(t,{default:direct,natural:buff,naturalIndex:1,baseline:row.root,effect:1.65})
  assert.deepEqual(examples([row])[0].original,direct.x)
})

test('Only the first eligible switch on each map contributes to held-out evidence',()=>{
  const rows=samples(48).flatMap(r=>[
    {...r,at:7,gain:1,swing:1},{...r,at:2,gain:.2,swing:0}
  ])
  const {stats}=fit(1,[rows])
  const info=stats.assist
  assert.equal(info.boards,48)
  assert.ok(info.updated)
  for(const point of info.curve){
    assert.ok(point.picks<=48)
    assert.equal(point.wins,0)
    assert.ok(point.value<=.2)
  }
})

test('A contextual forest can distinguish options from the same action family',()=>{
  const a={...buff.x,quality:5},b={...buff.x,quality:1}
  const rows=samples(48).map(r=>({...r,a,b}))
  const {model,stats}=fit(1,[rows])
  assert.equal(stats.assist.family,'forest')
  assert.equal(M.v13AutoPick('assist',[{x:b},{x:a}],model),1)
  assert.equal(M.v13AutoPick('assist',[{x:a},{x:b}],model),0)
})
