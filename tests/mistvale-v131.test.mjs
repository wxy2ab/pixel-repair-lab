import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {M,dir} from '../scripts/mistvale-v131-runtime.mjs'
import {createFFA,playFFA} from '../scripts/mistvale-free-for-all.mjs'
import {createHash} from 'node:crypto'
import {maps} from '../scripts/mistvale-v131-maps.mjs'
import {src,sha,rows} from '../scripts/mistvale-parallel.mjs'

test('Public policy features agree with the schedule and commitments survive exploration',()=>{
  const selected=new Set()
  for(const n of [2,3,4])for(const config of maps('dev',n,12)){
    const game=createFFA(config)
    try{
      const s=game.view(),x=M.v131Context(s)
      const next=M.v131Turn(s)
      assert.deepEqual(x,M.v131Inputs(config))
      const key=M.v131Pick(x,M.v131Weights)
      selected.add(key)
      assert.equal(next.plan.name,key)
      if(!config.townLimits)assert.equal(key,'prior')
      const a=next.next(s)
      const priv=structuredClone(s)
      priv.rng=45356;priv.eco.rng=10001
      priv.gold[1]=999999;priv.eco.stocks[1].stone=9999
      assert.deepEqual(M.v131Turn(priv).next(priv),a)
      assert.ok(game.act(a))
      assert.deepEqual(M.v131Context(game.view()),x)
      assert.equal(next.next({...s,round:2}),null)
      assert.equal(next.next({...s,side:1}),null)
    }finally{game.dispose()}
  }
  assert.ok(selected.has('prior')&&selected.size>1)
})
test('V13.1 preserves defaults and cancellation across its delegates',async()=>{
  const game=createFFA(maps('dev',3,1)[0])
  try{
    const s=game.view()
    const before=M.v13Turn(s).next(s),prior=M.v12dTurn(s).next(s)
    let running=true
    const driver=await M.v131Turn(s,M.v131Model,true,()=>running)
    running=false
    assert.equal(driver.next(s),null)
    assert.equal(await M.v131Turn(s,M.v131Model,true,()=>false),null)
    assert.equal(M.v131Turn(s,null),null)
    assert.equal(M.v131Turn(M.newGame(0)),null)
    assert.deepEqual(before,M.v13Turn(s).next(s))
    assert.deepEqual(prior,M.v12dTurn(s).next(s))
    const original=M.v131Turn(s,{prior:M.v13Model,choice:{}})
    assert.deepEqual(original.next(s),before)
  }finally{game.dispose()}
})
test('Negative matched results can veto the favorite while unrelated contexts stay independent',()=>{
  const arms=['prior','c5','e0']
  const land={arms,bias:[0,.8,.2],cells:[],guard:{'2/many':['c5']}}
  const config={race:2,sides:2,mode:'war',victory:'leaders',fog:'all',size:3,richness:2,townLimits:{actions:2,trade:1}}
  const choose=c=>M.v131Pick(M.v131Inputs({...config,...c}),{land})
  assert.equal(choose({}),'prior')
  assert.equal(choose({sides:3}),'c5')
  assert.equal(choose({townLimits:{actions:2,build:1}}),'c5')
  assert.equal(choose({townLimits:{}}),'prior')
  assert.equal(choose({race:4}),'prior')
})
test('The supplemental model changes only capped two-player war leader games',()=>{
  const fixed={arms:['d1'],bias:[1],cells:[]}
  const weights={...M.v131Weights,duel:fixed}
  let seen=0
  for(const n of [2,3,4])for(const c of maps('dev',n,36)){
    const x=M.v131Inputs(c)
    if(n===2&&c.mode==='war'&&c.victory==='leaders'&&c.townLimits){
      assert.equal(M.v131Pick(x,weights),'d1')
      assert.equal(M.v131Pick(x,{...weights,duel:null}),'prior')
      seen++
    }else assert.equal(M.v131Pick(x,weights),M.v131Pick(x,{land:weights.land,coast:weights.coast}))
  }
  assert.ok(seen)
})
test('A capped game preserves legality and town limits after movement, spending and promotion',()=>{
  const samples=[{sides:2,races:[0,1]},{sides:3,races:[5,3,1]},{sides:4,races:[4,5,0,2]}]
  for(const [i,entry] of samples.entries()){
    const rule=i===0?{actions:2,trade:1}:i===1?{actions:1,trade:1}:{actions:3,build:1,train:1,craft:1,trade:1}
    const g=createFFA({...entry,seed:634701003+i,size:3,mode:'city',victory:'eliminate',fog:'all',townLimits:rule})
    try{
      let total=0
      while(g.s.phase==='playing'&&g.s.round<=10){
        const driver=M.v131Turn(g.view())
        let count=0
        while(true){
          const s=g.view(),a=driver.next(s)
          assert.ok(++count<=6*s.units.length+150)
          assert.ok(g.act(a))
          if(a.kind==='end'||g.s.phase!=='playing')break
          ++total
          const used=M.townCounts(g.view())
          for(const [key,cap] of Object.entries(rule))assert.ok(used[key]<=cap)
        }
        while(g.s.phase==='playing'&&g.side)g.act({kind:'end'})
      }
      assert.ok(total>=10)
    }finally{g.dispose()}
  }
})
test('The standard engine reproduces complete accelerated trials from each strategy family',()=>{
  for(const [batch,arms] of [[4,['prior','c5','e0','f0','a2']],[5,['x0','x1','x2','x3']],[9,['d0','d1','p0','p1']]]){
    const data=rows(new URL('league/'+batch+'.jsonl',dir))
    for(const arm of arms){
      const g=data.find(t=>t.arm===arm&&t.config.sides===2&&t.config.fog==='all')
      assert.ok(g)
      const fixed={arms:[arm],bias:[1],cells:[]}
      const model={choice:{land:fixed,coast:fixed,duel:fixed},prior:M.v13Model}
      const hash=createHash('sha256')
      const result=playFFA(g.config,g.config.races.map((_,seat)=>s=>seat===g.seat?M.v131Turn(s,model):M.v12dTurn(s)),
        null,(s,i,a)=>hash.update(JSON.stringify([i,s.round,a])+'\n'))
      assert.equal(hash.digest('hex'),g.actionsSHA256,arm)
      assert.deepEqual(result,g.result)
    }
  }
})
test('The deployed model fits from training data alone',()=>{
  const file=new URL('../scripts/train-mistvale-v131.mjs',import.meta.url)
  const data=JSON.parse(src(new URL('league/fit.json',dir)))
  const weights=src(new URL('../games/mistvale/v131-weights.js',import.meta.url))
  assert.equal(sha(weights),data.sha)
  const r=spawnSync(process.execPath,[fileURLToPath(file),...data.input.map(a=>a.b),'--verify'],{encoding:'utf8',windowsHide:true})
  assert.equal(r.status,0,r.stderr)
  for(const name of ['land','coast','duel']){
    const header=data[name],head=M.v131Weights[name]
    assert.ok(header.complete>=24)
    if(!header.enabled){assert.equal(head,null);continue}
    assert.ok(header.best.wins>header.single.prior)
    for(const a of head.arms)assert.ok(M.v131Names.includes(a))
    for(const vector of [head.bias,...head.cells.flatMap(c=>Object.values(c))]){
      assert.equal(vector.length,head.arms.length)
      assert.ok(vector.every(Number.isFinite))
    }
  }
})
