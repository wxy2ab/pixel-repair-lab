import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {compare,stats,validatePanel,validatePlayer} from '../scripts/mistvale-evolution-crossfire-eval-run.mjs'

function tasks(){
  const all=[]
  for(const index of [51,52])for(const players of [2,3,4])for(let j=0;j<6;j++){
    const i=index*100+players*10+j
    for(let seat=0;seat<players;seat++)all.push({index,i,players,seat,terrain:'map'+i,victory:'leaders'})
  }
  return all
}
test('all 108 rotations on the 36 previously allocated leader maps are required',()=>{
  const jobs=tasks(),blocked=new Set(['map1'])
  validatePanel(jobs.toReversed(),blocked)
  assert.throws(()=>validatePanel(jobs.slice(0,-1),blocked))
  assert.throws(()=>validatePanel([...jobs,jobs[0]],blocked))
  assert.throws(()=>validatePanel(jobs,new Set([jobs[0].terrain])))
  const altered=structuredClone(jobs)
  altered[0].victory='eliminate'
  assert.throws(()=>validatePanel(altered,blocked))
})
test('the live weights exclude the retry head, old samples and altered coefficients',()=>{
  const path='../training/mistvale/evolution/wardpair/fit/67363cbf903f27a6fb10561247ab352a36e404c0f2baa7ac54b3958d3369ab0c/player.json'
  const head=JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'))
  assert.equal(validatePlayer(head),head)
  assert.throws(()=>validatePlayer({...head,'gain/pair':{w:[1]}}))
  assert.throws(()=>validatePlayer({switch:{...head.switch,rows:[]}}))
  head.switch.w[2]+=.01
  assert.throws(()=>validatePlayer(head))
})
test('only one real decision is allowed and the same seat must diverge after the public observation',()=>{
  const pass={kind:'end'},move={kind:'move',id:4,x:2,y:1,z:0}
  const old={terrain:'map',combat:2,hash:'A',trace:[[1,3,pass],[0,4,pass],[1,4,pass]]}
  const data={...old,hash:'B',trace:[...old.trace.slice(0,2),[1,4,move],[1,4,pass]]}
  const x=new Array(15).fill(0)
  x[0]=1
  const p={switch:{w:x}},choice={choice:'release',x,round:4}
  const entry={data,choices:[choice]}
  assert.equal(compare(old,entry,1,p).offset,2)
  assert.equal(compare(old,{data:old,choices:[]},1,p),null)
  assert.throws(()=>compare(old,{data,choices:[]},1,p))
  assert.throws(()=>compare(old,{data,choices:[choice,choice]},1,p))
  assert.throws(()=>compare(old,{data,choices:[{...choice,choice:'pair'}]},1,p))
  assert.throws(()=>compare(old,{...entry,data:{...data,combat:3}},1,p))
  assert.throws(()=>compare(old,entry,0,p))
  const early=structuredClone(entry)
  early.data.trace[0][2]=move
  assert.throws(()=>compare(old,early,1,p))
})
test('unchanged seats remain in denominators and gains and losses use the same physical seat',()=>{
  const score=(win,hash)=>({hash,win,timeout:false})
  const rows=tasks().map((t,j)=>({...t,results:{
    staged:score(j===0,'a'+j),learned:score(j===1,(j<2?'b':'a')+j)
  },change:j<2?{}:null,choice:j<2?{choice:'release'}:null,repairs:0,controlRepairs:0}))
  const s=stats(rows)
  assert.equal(s.play.all.games,108)
  assert.equal(s.play.all.maps,36)
  assert.deepEqual(s.choices.release,{seats:2,gained:1,lost:1,changed:2})
  assert.equal(s.choices.none.seats,106)
  assert.deepEqual(s.gained,['5120/1'])
  assert.deepEqual(s.lost,['5120/0'])
  assert.deepEqual(s.play.all.pairs.learnedVsStaged.ci95PP,[0,0])
})
