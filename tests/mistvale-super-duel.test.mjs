import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {readFile} from 'node:fs/promises'
import {runInNewContext} from 'node:vm'
for(const name of ['campaign','units','creatures','abilities','heroes','studies','items','tactics','engine','fog',
  'duel-weights','super-duel'])await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
function exchange(){
  const tiles=Array(7).fill('.......')
  const map={w:7,h:7,tiles,layers:[{w:7,h:7,z:0,tiles}],spawns:[
    {type:'leader',x:0,y:2,z:0,side:0},{type:'archer',x:2,y:3,z:0,side:0},
    {type:'leader',x:6,y:4,z:0,side:1},{type:'rider',x:4,y:3,z:0,side:1},
  ],limit:6,mission:'commander',gold:[0,0],recruits:[],loot:[],portals:[],veterans:[],
  treasure:{x:0,y:0,z:0,item:'crown'}}
  const s=M.newGame(M.chapters.push(map)-1,42)
  const [,a,,v]=s.units,odds=M.preview(s,a.id,v.id,0)
  return {s,pick:{a,u:a,v,i:0,odds,risk:M.exchangeOdds(a,v,odds),terrain:M.evasion(s,a)}}
}
const safe={count:0,harm:0,follow:0}
test('browser inference is deterministic, bounded and blind to unknown hexes, RNG and saves',async()=>{
  const {s,pick}=exchange()
  const before=structuredClone(s)
  const x=M.duelFeatures(pick,safe,s)
  assert.equal(x.length,M.duelModel.weights.length)
  assert.ok(x.every(Number.isFinite))
  const score=M.duelBonus(s,pick,safe)
  assert.equal(score,M.duelValue(x,M.duelModel))
  assert.ok(Math.abs(score)<=5&&score!==0)
  assert.notEqual(score,M.duelBonus(s,pick,{count:3,harm:45,follow:6}))
  assert.deepEqual(s,before)
  const context={MV:{stats:M.stats,distance:M.distance,explored:M.explored}}
  for(const file of ['duel-weights','super-duel'])
    runInNewContext(await readFile(new URL('../games/mistvale/'+file+'.js',import.meta.url),'utf8'),context)
  for(const key of ['rng','seed'])Object.defineProperty(s,key,{get(){throw Error('hidden '+key)}})
  assert.equal(context.MV.duelBonus(s,pick,safe),score)
  const mask=Array(49).fill('0')
  mask[pick.v.y*7+pick.v.x]='1'
  s.fog=[mask.join('')]
  assert.equal(context.MV.duelBonus(s,pick,safe),0)
  assert.equal(M.duelBonus({...before,side:1},pick,safe),0)
  assert.equal(M.duelValue(x,null),0)
  assert.equal(M.duelValue([],{weights:[0]}),0)
})


const stored=async name=>JSON.parse(await readFile(new URL('../training/mistvale/duel-v2/'+name+'.json',import.meta.url),'utf8'))
const script=fileURLToPath(new URL('../scripts/train-mistvale-duel.mjs',import.meta.url))
const run=(...args)=>JSON.parse(execFileSync(process.execPath,[script,...args],{encoding:'utf8'}).trim().split('\n').at(-1))
const [old,candidate,summary,report]=await Promise.all(['legacy','candidate','training','evaluation'].map(stored))
test('a v2 feature vector preserves the v1 action score and ignores unseen reinforcements',()=>{
  const {s,pick}=exchange()
  const earlier=M.duelFeatures(pick,safe,s,1)
  const now=M.duelFeatures(pick,safe,s,2)
  assert.equal(earlier.length,28)
  assert.equal(now.length,candidate.weights.length)
  assert.deepEqual(now.slice(0,earlier.length),earlier)
  assert.equal(M.duelValue(earlier,old),M.duelValue(now,old))
  assert.equal(M.duelValue(earlier,candidate),0)
  const unseen={x:5,y:3,z:0,side:1,id:77}
  Object.defineProperty(unseen,'type',{get(){throw Error('unexplored unit')}})
  s.units.push(unseen)
  const fog=Array(49).fill('0')
  fog[unseen.y*7+unseen.x]='1'
  s.fog=[fog.join('')]
  assert.deepEqual(M.duelFeatures(pick,safe,s,2),now)
})

function verifyReport(model){
  assert.deepEqual(model.lessons.map(stage=>stage.id),['plain','cover','crossfire','uneven','crossing','relief'])
  assert.deepEqual(model.stages.map(stage=>stage.id),[...model.lessons.map(l=>l.id),'atlas'])
  let train=model.start,test=model.testStart,pairs=0
  for(const lesson of model.lessons){
    assert.equal(lesson.start,train)
    assert.ok(lesson.pairs>0)
    train+=lesson.games
    pairs+=lesson.pairs
  }
  assert.ok(train<=model.testStart)
  assert.equal(train-model.start,model.train)
  assert.equal(pairs,model.pairs)
  for(const stage of model.stages){
    assert.equal(stage.start,test)
    test+=stage.games
  }
  assert.equal(test-model.testStart,model.test)
  for(const id of ['baseline','legacy','learned']){
    assert.equal(model.stages.reduce((total,stage)=>total+stage[id],0),model[id].wins)
  }
  for(const [i,id] of ['baseline','legacy'].entries())
    assert.equal(model.learned.wins-model[id].wins,model.gains[i]-model.losses[i])
  assert.ok(model.weights.every(Number.isFinite))
}

test('published weights require better paired wins and return than both references',()=>{
  const release={...candidate,...summary,...report}
  verifyReport(release)
  assert.ok(summary.train>=40000&&report.test>=5000)
  assert.ok(summary.start>old.testStart+old.test)
  const better=['baseline','legacy'].every(id=>report.learned.wins>report[id].wins&&
    report.learned.meanReturn>report[id].meanReturn)
  assert.equal(report.publish,better)
  assert.deepEqual(M.duelModel,better?release:old)
})
test('stored training transitions reproduce coefficients without simulating games',()=>{
  const result=run('--refit')
  assert.equal(result.refit,true)
  assert.deepEqual(result.weights,candidate.weights)
  assert.equal(result.bias,candidate.bias)
  assert.equal(result.pairs,summary.pairs)
})

test('workers exercise all stages on independent development seeds',()=>{
  const sample=run('--dev','--scale=0.002','--jobs=2')
  verifyReport(sample)
  assert.equal(sample.weights.length,candidate.weights.length)
  assert.ok(sample.start>report.testStart+report.test)
})

