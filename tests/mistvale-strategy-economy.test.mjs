import test from 'node:test'
import assert from 'node:assert/strict'
for(const file of ['campaign','tide-early','tide-middle','tide-finale','grove','forge','sky','dusk','dusk-early',
  'dusk-middle','dusk-finale','atlas-v2','legacy','units','creatures','abilities','heroes','studies','hero-ai',
  'items','gear-advisor','pack-gear','scenarios','expeditions','puzzles','economy','tactics','engine','operations',
  'chronicles','tide','tide-ai','wild','missions','stories','library','transport','domains','world','fog-chapters',
  'fog','strategy-field','strategy-economy'])await import('../games/mistvale/'+file+'.js')
const M=globalThis.MV
const city=(cfg={})=>M.createExpedition({mode:'city',seed:74,sides:2,race:0,project:'off',...cfg})
function context(s,side=0,turns=M.mapOf(s).limit-s.round+Number(side>=s.side)){
  const seen=s.units.filter(u=>!u.side||!s.fog||M.explored(s,u))
  return {map:M.mapOf(s),turns,own:seen.filter(u=>u.side===side),foes:seen.filter(u=>u.side!==side),
    unitValue:u=>M.strategyUnit(s,u)}
}
const value=(s,side=0,turns)=>M.strategyEconomy(s,side,context(s,side,turns))
const order=(op,type,extra)=>({kind:'economy',op,type,...extra})
const play=(s,a)=>assert.ok(M.act(s,a),JSON.stringify(a))

test('fixed production pays only before the deadline, a random cache pays once immediately',()=>{
  const initial=city({seed:0})
  for(const [id,x,y,type] of [[2,15,9,'metal'],[2,14,12,'gold'],[5,12,6,'gem']]){
    const s=structuredClone(initial)
    play(s,{kind:'move',id,x,y,z:0})
    assert.ok(M.valid(s))
    // Isolate the economic event from any vacated recruitment tile.
    const base={...initial,units:s.units}
    if(type==='gem'){
      assert.equal(s.eco.stocks[0].gem-initial.eco.stocks[0].gem,2)
      assert.equal(M.strategyStockGain(base,0,context(base),type,2),value(s)-value(base))
    }else{
      const extra=type==='gold'?M.income(s)-M.income(base):
        M.economy.production(s).metal-M.economy.production(base).metal
      assert.equal(extra,type==='gold'?3:2)
      assert.ok(value(s)>value(base))
      assert.equal(value(s,0,1),value(base,0,1))
    }
  }
})

test('recruiting spends reserve, factory branches differ, quotas actually limit conversion',()=>{
  const s=city()
  const r=structuredClone(s)
  play(r,{kind:'recruit',type:'infantry',...M.recruitCells(r)[0]})
  assert.ok(value(r)<value(s))
  assert.ok(value(r)+M.strategyUnit(r,r.units.at(-1))>value(s))
  const mill=structuredClone(s)
  play(mill,order('build','mill'))
  assert.ok(value(mill)>value(s))
  const branches=[1,2].map(branch=>{
    const b=structuredClone(mill)
    play(b,order('upgrade','mill',{branch,index:0}))
    return value(b)
  })
  assert.notEqual(...branches)
  const limited=city({townLimits:{actions:1}})
  play(limited,order('build','academy'))
  assert.equal(value(limited,0,1),0)
  assert.ok(value(limited,0,2)>0)
  for(const type of ['academy','forge']){
    const b=structuredClone(s)
    play(b,order('build',type))
    assert.ok(value(b,0,1)>value(s,0,1))
    const before=value(b)
    play(b,type==='academy'?order('train','vigor',{id:2}):order('craft','boots'))
    assert.ok(value(b)<before)
  }
})

test('site exposure lowers future yield, a lethal fort earns more under threat',()=>{
  const s=city(),p=M.mapOf(s).economy.sources[0]
  s.eco.owners[0]=0
  const safe=value(s)
  const fort=order('fortify','node',{x:p.x,y:p.y,z:p.z})
  const quiet=structuredClone(s)
  play(quiet,fort)
  const foe=s.units.find(u=>u.side&&u.type!=='leader')
  Object.assign(foe,M.neighbors(p.x,p.y,p.z)[0],{hp:6})
  const exposed=value(s)
  assert.ok(exposed<safe)
  play(s,fort)
  assert.ok(M.defensePreview(s,foe,p).failed)
  assert.ok(value(s)-exposed>Math.max(0,value(quiet)-safe))
})

test('marginal prices match revaluation, saturate and cannot profit from a trading cycle',()=>{
  for(const cfg of [{},{townLimits:{trade:1}},{townLimits:{actions:1}}]){
    const s=city(cfg)
    const base=value(s)
    const quote=M.strategyStockQuote(s,0,context(s))
    for(const k of ['gold',...Object.keys(s.eco.stocks[0])]){
      const added=structuredClone(s)
      if(k==='gold')added.gold[0]+=3
      else added.eco.stocks[0][k]+=3
      assert.equal(quote(k,3),value(added)-base)
      assert.ok(quote(k,3)>=0)
      assert.ok(quote(k,99999)<1000)
    }
  }
  const s=city(),before=value(s)
  play(s,order('sell','crystal',{amount:3}))
  play(s,order('buy','crystal',{amount:3}))
  assert.ok(value(s)<before)
  const f=city({mode:'puzzle'})
  assert.equal(f.eco,undefined)
  assert.ok(value(f)>0)
  assert.equal(value(f,0,1),0)
  assert.equal(M.strategyEconomy(f,0,{...context(f),map:{...M.mapOf(f),frontDrill:true}}),0)
})

test('valuation is pure, reads no live RNG and masks rival reserves and hidden mines',()=>{
  const s=city({fog:'all'})
  const foe=s.units.find(u=>u.side&&u.type==='leader')
  Object.assign(foe,{x:s.units[0].x+1,y:s.units[0].y})
  assert.ok(M.explored(s,foe))
  const baseline=value(s,1)
  const i=M.mapOf(s).economy.sources.findIndex(p=>!M.explored(s,p))
  assert.ok(i>=0)
  s.eco.owners[i]=1
  s.gold[1]+=100
  s.eco.stocks[1].crystal+=100
  assert.equal(value(s,1),baseline)
  const clean=city(),before=structuredClone(clean)
  for(const side of [0,1])assert.ok(Number.isFinite(value(clean,side)))
  assert.deepEqual(clean,before)
  for(const [obj,k] of [[clean,'seed'],[clean,'rng'],[clean.eco,'rng']])
    Object.defineProperty(obj,k,{get(){throw Error('Private stream')}})
  for(const side of [0,1])assert.equal(value(clean,side),value(before,side))
})

test('720 legal buy and sell round trips across races and levels of scarcity never create strength',()=>{
  let pairs=0
  for(let seed=0;seed<72;seed++){
    const s=city({seed,sides:2+seed%3,race:seed%6,richness:1+Math.floor(seed/6)%3})
    for(const side of [0,1])for(const k of Object.keys(M.ecoStock(s))){
      const t=structuredClone(s)
      t.side=side
      const start=value(t,side)
      play(t,order('buy',k))
      play(t,order('sell',k))
      assert.ok(value(t,side)<=start+1e-8,JSON.stringify({seed,side,k}))
      pairs++
    }
  }
  assert.equal(pairs,720)
})
