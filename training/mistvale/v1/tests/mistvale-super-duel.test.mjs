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

function verifyReport(model){
  assert.deepEqual(model.lessons.map(stage=>stage.id),['plain','cover','crossfire','uneven'])
  let train=1,test=model.testStart,pairs=0,base=0,learned=0
  for(const lesson of model.lessons){
    assert.equal(lesson.start,train)
    assert.equal(lesson.holdout.start,test)
    assert.ok(lesson.pairs>0)
    train+=lesson.games
    test+=lesson.holdout.games
    pairs+=lesson.pairs
    base+=lesson.holdout.baseline
    learned+=lesson.holdout.learned
  }
  assert.ok(train<=model.testStart)
  assert.equal(train-1,model.train)
  assert.equal(test-model.testStart,model.test)
  assert.equal(pairs,model.pairs)
  assert.equal(base,model.baseline.wins)
  assert.equal(learned,model.learned.wins)
  assert.equal(learned-base,model.gains-model.losses)
  assert.ok(model.weights.every(Number.isFinite))
}
test('shipped training and paired holdout results cover disjoint seeds',()=>{
  verifyReport(M.duelModel)
  assert.ok(M.duelModel.train>=5000&&M.duelModel.test>=1000)
})

test('a small independent run exercises real engine battles and all four curriculum stages',()=>{
  const script=fileURLToPath(new URL('../scripts/train-mistvale-duel.mjs',import.meta.url))
  const out=execFileSync(process.execPath,[script,'--dev','--scale=0.01'],{encoding:'utf8'})
  const sample=JSON.parse(out.trim().split('\n').at(-1))
  verifyReport(sample)
  assert.equal(sample.weights.length,M.duelModel.weights.length)
  assert.ok(sample.testStart+sample.test<M.duelModel.testStart)
})

