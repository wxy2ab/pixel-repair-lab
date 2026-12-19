import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {support} from '../scripts/mistvale-evolution-routing-buff.mjs'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'

const end={kind:'end'}
const unit=(id,x,fields={})=>({id,x,hp:32,side:0,sp:6,skills:[],...fields})
function scene(...units){
  return {chapter:1,round:3,seat:0,side:0,phase:'playing',units}
}
function engine(){
  const skills={
    rally:{kind:'buff',stat:'damage',duration:2,reach:2,power:20},
    ward:{kind:'buff',stat:'guard',duration:2,reach:2,power:20},
    aim:{kind:'buff',stat:'accuracy',duration:2,reach:2,power:15},
    zap:{kind:'attack',enemy:true},weak:{kind:'debuff',enemy:true}
  }
  return {skills,v4Visible:v=>v,mapOf:()=>({limit:45}),distance:(a,b)=>Math.abs(a.x-b.x),
    stats:u=>({mp:3,reach:3,attacks:[{strikes:2,damage:u.power??10}]}),
    abilities:u=>u.skills,skillPoints:u=>u.sp,skillCap:u=>u.hero||u.type==='leader'?8:6,
    skillCost:()=>2,skillPreview:(s,id,k,target)=>{
      const u=s.units.find(a=>a.id===id),v=s.units.find(a=>a.id===target)
      assert.ok(u!==v&&!u.side&&!v.side&&!u.acted&&!u.guard)
      assert.equal(skills[k].kind,'buff')
      return v.blocked?null:{until:s.round+2}
    }}
}
const finish=()=>({next:()=>end})

test('Only replace end and prefer a recent attacker, then recheck the new state and retain the exact end',()=>{
  const s=scene(unit(1,1,{skills:['weak','rally']}),unit(2,2,{acted:true}),
    unit(3,3,{acted:true}),unit(4,5,{side:1}))
  const orders=[{kind:'move',id:3},{kind:'attack',id:3,target:4},end]
  const observed=[],model={memory:{}}
  let n=0
  const previous=(live,p)=>{
    assert.equal(live,s)
    assert.equal(p,model)
    return {plan:{name:'base'},next:()=>orders[n++]}
  }
  const driver=support(engine(),previous,s,model,e=>observed.push(e))
  assert.equal(driver.plan.name,'base')
  assert.equal(driver.next(),orders[0])
  assert.equal(driver.next(),orders[1])
  assert.deepEqual(observed,[])
  const a=driver.next()
  assert.deepEqual(a,{kind:'skill',id:1,skill:'rally',target:3})
  assert.deepEqual(observed,[{round:3,quiet:false,action:a}])
  const next=structuredClone(s)
  next.units[0].acted=true
  assert.equal(driver.next(next),end)
  assert.equal(driver.next(next),end)
  assert.equal(n,3)
  assert.equal(driver.next({...next,round:4}),null)
  assert.equal(driver.next({...next,side:1}),null)
  assert.equal(driver.next({...next,phase:'won'}),null)
  assert.equal(support(engine(),()=>null,s,model),null)
})

test('Preserve SP except to protect a threatened lord, and obey preview and command limits',()=>{
  const s=scene(unit(1,1,{skills:['ward'],sp:3}),unit(2,2,{acted:true}),unit(3,4,{side:1}))
  const api=engine()
  const pick=()=>support(api,finish,s,{}).next()
  assert.equal(pick(),end)
  s.units[1].type='leader'
  assert.deepEqual(pick(),{kind:'skill',id:1,skill:'ward',target:2})
  s.units[1].blocked=true
  assert.equal(pick(),end)
  delete s.units[1].blocked
  s.units[0].sp=1
  assert.equal(pick(),end)
  s.units[0].sp=4
  api.skillPreview=()=>({until:s.round+1})
  assert.equal(pick(),end)
  const many=scene(...[1,2,3].map(i=>unit(i,i,{skills:['aim']})),unit(4,4,{side:1}))
  const d=support(engine(),finish,many,{})
  const a=d.next(),b=d.next()
  assert.ok(a.kind==='skill'&&b.kind==='skill'&&a.id!==b.id)
  assert.equal(d.next(),end)
})

test('Portable selector reads only the visible board, with a full-SP, once-only quiet option',()=>{
  const visible=scene(unit(1,1,{type:'leader',sp:8,skills:['rally']}),
    unit(2,2,{power:17}),unit(3,3,{hero:{level:2},sp:8,skills:['ward']}))
  const secret={...visible,get units(){throw Error('unfiltered board')},
    get rng(){throw Error('combat stream')},get seed(){throw Error('map identity')}}
  const api={...engine(),v4Visible:s=>{assert.equal(s,secret);return visible}}
  const installed=runInNewContext('('+support.toString()+')')
  const driver=options=>installed(api,finish,secret,{weights:{support:options}})
  const d=driver({})
  assert.equal(d.next().kind,'skill')
  assert.equal(d.next(),end)
  assert.equal(driver({quiet:false}).next(),end)
  visible.units[0].sp=7
  visible.units[2].sp=7
  assert.equal(driver({}).next(),end)
  visible.units[1].skills=['aim']
  assert.equal(driver({}).next(),end)
})

test('A native allied buff stays through the next physical turn and expires on the following turn',()=>{
  // A scripted opening with no AI opponents. Exercise the wraparound in
  // the hot-seat adapter and the actual SP, status and XP accounting.
  const game=open({seed:135,races:[0,0,0],size:3,fog:'all',victory:'leaders'})
  try{
    game.act(end)
    const v=game.view(),events=[],seat=v.seat
    const d=support(M,finish,v,{},evt=>events.push(evt))
    const a=d.next()
    assert.equal(a.kind,'skill')
    assert.equal(a.skill,'rally')
    assert.equal(events.length,1)
    assert.equal(events[0].quiet,true)
    const caster=()=>game.s.units.find(u=>u.id===a.id)
    const target=()=>game.s.units.find(u=>u.id===a.target)
    const active=()=>M.skillEffects(game.s,target()).list.some(e=>e.id===a.skill&&e.source===a.id)
    const sp=M.skillPoints(caster()),xp=caster().hero?.xp??0
    game.act(a)
    assert.equal(M.skillPoints(caster()),sp-M.skillCost(a.skill))
    assert.ok(caster().hero.xp>xp)
    assert.equal(d.next(game.view()),end)
    for(let k=0;k<3;k++)game.act(end)
    assert.equal(game.side,seat)
    assert.ok(active())
    for(let k=0;k<3;k++)game.act(end)
    assert.equal(game.side,seat)
    assert.ok(!active())
  }finally{game.dispose()}
})
