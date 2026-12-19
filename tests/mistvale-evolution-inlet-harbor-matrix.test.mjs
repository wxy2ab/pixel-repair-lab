import assert from 'node:assert/strict'
import {after,test} from 'node:test'
import {setPriority,constants} from 'node:os'
import {readFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {runInNewContext} from 'node:vm'
import {matrix} from '../scripts/mistvale-evolution-inlet-harbor-matrix.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {open}=await import('../scripts/mistvale-v138-ffa.mjs')
const {M}=await import('../scripts/mistvale-v136-forks.mjs')
const {installKnownForts}=await import('../scripts/mistvale-evolution-known-forts.mjs')
const {protectedView}=await import('../scripts/mistvale-evolution-inlet-sight.mjs')
const undo=installKnownForts(M),mask=protectedView(M)
after(()=>{mask.close();undo()})
const eq=assert.deepEqual
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
function sample(v,fn=matrix){
  return mask.wrap(s=>({next:()=>fn(M,s)}))(v).next(v)
}
function fixture(sides,fog,fn){
  const g=open({sides,seed:1381,races:Array(sides).fill(0),fog})
  try{
    const v=g.view()
    v.config.seed=0
    fn(v)
  }finally{g.dispose()}
}
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1.1e-6,a+' vs '+b)
function lane(v){
  const {w,h,tiles}=M.mapOf(v)
  for(let x=1;x<w-1;x++)for(let y=3;y<h-3;y++)
    if([-2,-1,0,1,2].every(k=>'fr.hvc'.includes(tiles[y+k][x])))return {x,y}
  assert.fail('Missing test firing lane')
}

test('fixed finite public schema for all nine player and fog combinations, with no browser imports',t=>{
  const src=readFileSync(new URL('../scripts/mistvale-evolution-inlet-harbor-matrix.mjs',import.meta.url),'utf8')
  const offline=runInNewContext(src.replace('export function matrix','function matrix')+'\nmatrix')
  let schema,n=0,ms=0
  for(const sides of [2,3,4])for(const fog of ['all','partial','off'])fixture(sides,fog,v=>{
    const before=digest(v),x=sample(v)
    eq(digest(v),before)
    eq(JSON.stringify(sample(v,offline)),JSON.stringify(x))
    schema??=Object.keys(x)
    eq(Object.keys(x),schema)
    assert.ok(Object.values(x).every(Number.isFinite))
    eq([schema.length,x.players,x.own_units,x.knownSides+x.unseenSides],[249,sides,6,sides-1])
    if(fog==='all'){
      eq([x.foe_units,x.pairs,x.own_shots,x.own_exposed,x.eta],[0,0,0,0,25])
      assert.ok(x.homeEta<25&&x.homeGap<100)
    }
    if(fog==='off')eq(x.foe_units,6*(sides-1))
    sample(v,(P,s)=>{
      const start=performance.now()
      for(let j=0;j<8;j++){matrix(P,s);n++}
      ms+=performance.now()-start
    })
  })
  t.diagnostic('R1 with mask already installed: '+n+' samples, '+(ms/n).toFixed(3)+' ms/sample')
})

test('hidden enemies and private inventory do not influence the public pressure',()=>{
  fixture(3,'all',v=>{
    const baseline=sample(v)
    const home=M.mapOf(v).spawns.find(p=>p.type==='leader'&&p.side===1)
    assert.ok(!M.explored(v,home))
    v.units.push({...home,mp:9,gear:'cloak',id:800,get hp(){throw Error('unseen target')}})
    v.gold[1]=12345
    v.eco.stocks[1].wood=12345
    v.commands[1].points=12345
    for(const [o,k] of [[v,'seed'],[v,'rng'],[v.config,'seed'],[v,'hired']])
      Object.defineProperty(o,k,{get(){throw Error('private field '+k)}})
    eq(sample(v),baseline)
  })
})

test('weapon exchanges match engine odds, while moving into range remains a separate estimate',()=>{
  fixture(2,'off',v=>{
    const {x,y}=lane(v)
    const bow={...v.units[2],x,y:y-2,sp:0},enemy={...v.units[6],x,y}
    v.units=[bow,enemy]
    const out=sample(v)
    const w=M.stats(bow).attacks.find(t=>t.reach>=2)
    const odds=M.exchangeOdds(bow,enemy,M.forecast(v,bow,enemy,w))
    eq([out.own_shots,out.own_art,out.foe_exposed,out.foe_bestFocus],[1,0,1,1])
    approx(out.own_readyDamage,odds.dealt)
    approx(out.own_counter,odds.taken)
    approx(out.own_kill,odds.kill)
    approx(out.foe_lordDamage,odds.dealt)
    bow.y=y-2;enemy.y=y+2
    const far=sample(v)
    eq([far.own_shots,far.own_readyDamage,far.own_reachOnly],[0,0,1])
    assert.ok(far.eta>0&&far.eta<1)
    bow.acted=true
    eq(sample(v).foe_exposed,0)
  })
})

test('enemy squads cannot form a coalition in the focus count or combine their damage',()=>{
  fixture(3,'off',v=>{
    const {x,y}=lane(v)
    const left={...v.units[8],x,y:y-2},right={...v.units[14],x,y:y+2}
    v.units=[{...v.units[0],x,y},left,right]
    const split=sample(v)
    eq([split.own_multiFront,split.own_bestFocus,split.own_lordPressure,split.otherFront],[1,1,1,1])
    right.side=left.side
    const same=sample(v)
    eq([same.own_multiFront,same.own_bestFocus,same.own_lordPressure,same.otherFront],[0,2,2,0])
    assert.ok(same.own_lordDamage>split.own_lordDamage)
  })
})

test('front screen, healing, signed active modifiers and equipment respond to the live formation',()=>{
  fixture(2,'off',v=>{
    const {x,y}=lane(v)
    const lord={...v.units[0],x,y},guard={...v.units[1],x,y:y-1}
    const medic={...v.units[3],x,y:y+1},bow={...v.units[8],x,y:y-2}
    v.units=[lord,bow]
    const isolated=sample(v)
    v.units.push(guard,medic)
    const protectedLord=sample(v)
    assert.ok(protectedLord.foe_screen>=1&&protectedLord.own_lordGuard===1)
    assert.ok(protectedLord.own_lordDamage<isolated.own_lordDamage)
    eq(protectedLord.own_lordHeal,1)
    guard.effects=[{skill:'rally',until:3},{skill:'mark',until:4},{skill:'ward',until:0}]
    lord.gear='cloak'
    const modified=sample(v)
    eq([modified.own_gear,modified.own_cloak],[1,1])
    assert.ok(modified.own_lordEvade>protectedLord.own_lordEvade)
    eq(modified.own_bonus-protectedLord.own_bonus,20)
    eq(modified.own_penalty-protectedLord.own_penalty,-12)
    assert.notEqual(modified.duel_line_bow,protectedLord.duel_line_bow)
  })
})

const dir=new URL('../training/mistvale/evolution/inlet-ferry-economy/714c825564178d663b46361b6d98eb6ccf618a022a57d1f0e51c6c59be82a6e1/',import.meta.url)
const traceFile=new URL('games/7296-1-pincer.json.gz',dir)
test('sealed SEARCH 7296: actual public attacks recorded before all four lord strikes',{skip:!existsSync(traceFile)},()=>{
  const plan=JSON.parse(readFileSync(new URL('plan.json',dir)))
  eq(plan.split,'search')
  const {map}=plan.jobs.find(j=>j.map.i===7296)
  const {link,one,receipt,request}=JSON.parse(gunzipSync(readFileSync(traceFile)))
  eq(link,digest([request,one,receipt]))
  eq(link,'f4b747fb1440313c053697ce9f3af028caf5c5acdbda1d877c87dfe41722c8a5')
  const g=open(map.config),hits=[]
  try{
    for(const [seat,round,a] of one.data.trace){
      eq([g.side,g.s.round],[seat,round])
      if(seat===1){
        const v=g.view()
        v.config.seed=0
        const snapshot=sample(v)
        assert.ok(Object.values(snapshot).every(Number.isFinite))
        if(a.kind==='attack'&&a.target===1){
          assert.ok(snapshot.own_shots>0&&snapshot.foe_lordDamage>0)
          hits.push([round,a.id])
        }
      }
      g.act(a)
    }
    eq(hits,[[5,9],[5,16],[5,15],[6,12]])
    eq(g.result(),one.data.result)
  }finally{g.dispose()}
})
