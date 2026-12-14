import test from 'node:test'
import assert from 'node:assert/strict'
for(const file of ['campaign','legacy','units','creatures','abilities','heroes','studies','hero-ai','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library'])
  await import('../games/mistvale/'+file+'.js')
const M=globalThis.MV
const load=s=>JSON.parse(JSON.stringify(s))
const preview=(s,{id,skill,target})=>M.skillPreview(s,id,skill,target)

function duel(skill,{veil=false,lens=false}={}){
  const s=M.newGame(0,2026)
  s.gold[0]=400
  for(const k in M.ecoStock(s))s.eco.stocks[0][k]=100
  const [lord,foot,,priest,,foe]=s.units
  Object.assign(lord,{x:3,y:5})
  Object.assign(foe,{x:5,y:6})
  const caster=skill==='piercingtip'?foot:skill==='soulshard'?priest:lord
  const id=caster.id
  assert.ok(M.act(s,{kind:'learn',id,skill}))
  if(veil){
    const support=M.spawn(s,{type:'dryad',side:1,x:6,y:6})
    foe.effects=[{skill:'veil',source:support.id,until:s.round+2}]
  }
  if(lens){
    s.bag.trueglass=1
    assert.ok(M.act(s,{kind:'equip',id,item:'trueglass'}))
  }
  return {s,caster,foe,action:{kind:'skill',id,target:foe.id,skill}}
}

const read=(s,id)=>s.units.find(u=>u.id===id)
const cloneGame=(s,seed)=>{
  const game=structuredClone(s)
  game.seed=seed
  return game
}

test('true attacks follow the displayed accuracy over matched seeds, evade and equipment',t=>{
  const n=10000
  for(const skill of ['piercingtip','soulshard']){
    const counts=[]
    for(const options of [{},{veil:true},{veil:true,lens:true}]){
      const {s,caster,foe,action}=duel(skill,options)
      assert.ok(M.valid(load(s)))
      const p=preview(s,action)
      const chance=100-M.evasion(s,foe)+(skill==='soulshard'?8:0)+(options.lens?10:0)
      assert.equal(p.chance,chance)
      assert.equal(p.damageType,'true')
      assert.equal(p.damage,skill==='soulshard'?9:12)
      assert.equal(p.expected,p.damage*chance/100)
      const sp=M.skillPoints(caster)
      let hits=0
      for(let seed=1;seed<=n;seed++){
        const game=cloneGame(s,seed)
        const events=M.act(game,action),e=events[0]
        const actor=read(game,caster.id),target=read(game,foe.id)
        assert.equal(e.chance,chance)
        assert.equal(e.impact,undefined)
        assert.equal(e.damage,e.miss?0:p.damage)
        assert.equal(foe.hp-target.hp,e.damage)
        assert.equal(game.rng,s.rng)
        assert.equal(game.skillCasts,1)
        assert.equal(actor.sp,sp-p.spCost)
        assert.ok(actor.acted&&actor.mp===0)
        if(!e.miss)hits++
      }
      const actual=hits/n,expected=chance/100
      const sigma=Math.sqrt(expected*(1-expected)/n)
      t.diagnostic(skill+' '+JSON.stringify(options)+' '+hits+'/'+n+' expected '+chance+'%')
      assert.ok(Math.abs(actual-expected)<4*sigma)
      counts.push(hits)
    }
    // With identical dice, hostile evasion must reduce hits. Improving aim
    // compensates for part, but not all, of the evasion penalty.
    assert.ok(counts[0]>counts[2]&&counts[2]>counts[1])
  }
})

function sethi(){
  const s=M.newGame(0,2026)
  const foe=s.units[5]
  s.hired=['sethi']
  const hero={id:'sethi',level:1,xp:0,talents:{},origin:1}
  const caster=M.spawn(s,{x:5,y:5,side:0,type:'mage',hero})
  const support=M.spawn(s,{x:6,y:6,side:1,type:'smith'})
  foe.effects=[{skill:'ward',source:support.id,until:3}]
  Object.assign(foe,{x:5,y:6})
  const action={kind:'skill',id:caster.id,target:foe.id,skill:'art_sethi'}
  return {s,caster,foe,action}
}

test('a missed Sethi cast neither dispels nor kills and consumes the same action and SP',()=>{
  for(const fatal of [false,true]){
    const {s,foe,caster,action}=sethi()
    if(fatal)foe.hp=2
    const p=preview(s,action)
    assert.equal(p.dispels,1)
    assert.equal(p.killChance,fatal?p.chance/100:0)
    const seen=new Set()
    for(let seed=1;seed<=256&&seen.size<2;seed++){
      const game=cloneGame(s,seed)
      const events=M.act(game,action),e=events[0]
      seen.add(!!e.miss)
      assert.equal(e.impact,undefined)
      assert.equal(e.damage,e.miss?0:p.damage)
      assert.equal(e.dispels,e.miss?undefined:1)
      assert.equal(events.some(e=>e.kind==='death'),fatal&&!e.miss)
      const target=read(game,foe.id),actor=read(game,caster.id)
      if(e.miss)assert.deepEqual(target,foe)
      else if(fatal)assert.equal(target,undefined)
      else assert.equal(target.effects,undefined)
      assert.equal(actor.sp,M.skillPoints(caster)-p.spCost)
      assert.ok(actor.acted&&actor.mp===0)
      assert.equal(game.rng,s.rng)
      assert.equal(game.skillCasts,1)
      assert.equal(M.act(game,action),null)
      assert.ok(M.valid(load(game)))
    }
    assert.equal(seen.size,2)
  }
})

test('previews ignore both private draws, save replay is exact and weapon RNG is not accessed',()=>{
  for(const skill of ['piercingtip','soulshard','swiftshot','cinderfall']){
    const {s,action}=duel(skill)
    const before=load(s),p=preview(s,action)
    const noRead=()=>{throw Error('Unexpected random draw')}
    const masked=load(s)
    for(const key of ['seed','rng'])Object.defineProperty(masked,key,{get:noRead})
    assert.deepEqual(preview(masked,action),p)
    assert.ok(M.skillTargets(masked,action.id,skill).includes(action.target))
    assert.deepEqual(load(s),before)
    const seen=new Set()
    for(let seed=1;seed<=512;seed++){
      const game=cloneGame(s,seed),replay=load(game)
      const events=M.act(game,action),e=events[0]
      assert.equal(game.rng,s.rng)
      Object.defineProperty(replay,'rng',{get:noRead})
      assert.deepEqual(M.act(replay,action),events)
      assert.deepEqual(replay.units,game.units)
      if(e.miss){
        assert.equal(e.damage,0)
        assert.equal(e.impact,undefined)
        assert.equal(read(game,action.id).xp,read(s,action.id).xp)
        seen.add('miss')
      }else{
        assert.equal(e.damage,e.impact?p[e.impact+'Damage']:p.damage)
        seen.add(e.impact??'normal')
      }
    }
    assert.ok(seen.has('miss')&&seen.has('normal'))
    if(p.crit)assert.ok(seen.has('crit'))
    if(p.damageType==='true')assert.equal(seen.size,2)
  }
})
