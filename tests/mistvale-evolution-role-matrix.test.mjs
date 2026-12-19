import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {packed,root} from '../scripts/mistvale-evolution-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {matrix} from '../scripts/mistvale-evolution-role-matrix.mjs'
const M=runtime(),portable=runInNewContext('('+matrix.toString()+')')
function board(t,overrides={}){
  const g=open({seed:135,size:3,races:[0,4],...overrides})
  t.after(()=>g.dispose())
  const {s}=g
  s.round=17
  s.units=s.units.filter(u=>u.type==='leader')
  const add=(x,y,type,side=0,extra={})=>Object.assign(M.spawn(s,{x,y,z:0,side,type}),{ffa:true,mp:0},extra)
  return {g,add}
}
const at=(data,u,v)=>data.pairs.find(p=>p.a===u.id&&p.b===v.id)

function checked(g){
  const s=g.view(),copy=structuredClone(s),snap=g.snapshot(),x=matrix(M,s)
  assert.equal(x.pairs.length,x.own.length*x.foes.length)
  assert.equal(new Set([...x.own,...x.foes].map(u=>u.id)).size,x.own.length+x.foes.length)
  assert.equal(new Set(x.pairs.map(p=>p.a+'/'+p.b)).size,x.pairs.length)
  assert.deepEqual(JSON.parse(JSON.stringify(x)),x)
  assert.deepEqual(structuredClone(portable(M,s)),x)
  assert.deepEqual(s,copy)
  assert.deepEqual(g.snapshot(),snap)
  for(const p of x.pairs){
    const {forward:f,reverse:r}=p
    const val=o=>o.potential?Math.max(0,o.net):0
    assert.equal(p.net,(f.legal?val(f):0)-val(r))
    assert.equal(p.potentialNet,val(f)-val(r))
    assert.equal(r.legal,false)
    for(const o of [f,r]){
      assert.equal(!!o.action,o.legal)
      assert.equal(!!o.attack,o.potential)
      if(o.potential){
        assert.equal(o.net,o.dealt-o.taken)
        assert.ok(o.kill>=0&&o.kill<=1&&o.loss>=0&&o.loss<=1)
      }else assert.equal(o.net,null)
    }
  }
  return x
}

test('stationary attack, counter and screened return use engine odds even after a unit spent its action',t=>{
  const {g,add}=board(t)
  const a=add(14,7,'archer'),v=add(14,10,'archer',1,{acted:true})
  const solo=at(matrix(M,g.view()),a,v)
  const cover=add(14,8,'infantry',0,{acted:true})
  const p=at(checked(g),a,v)
  assert.equal(p.distance,3)
  assert.equal(p.sight,true)
  assert.equal(p.forward.legal,true)
  assert.equal(p.reverse.reason,'enemy-turn')
  assert.ok(p.forward.taken<solo.forward.taken)
  assert.deepEqual(p.forward.counter.screens,[cover.id])
  assert.deepEqual(p.reverse.attack.screens,[cover.id])
  assert.ok(p.forward.counter.tactics.some(t=>t.name==='前排掩护'&&t.percent===-25))
  const odds=M.preview(g.view(),a.id,v.id,p.forward.action.attack)
  const expected=M.exchangeOdds(a,v,odds)
  for(const k of ['dealt','taken','kill','loss'])assert.equal(expected[k],p.forward[k])
  assert.ok(p.net>0)
  a.acted=true
  const spent=at(checked(g),a,v)
  assert.equal(spent.forward.reason,'acted')
  assert.equal(spent.forward.action,null)
  assert.equal(spent.forward.focus,0)
  assert.equal(spent.forward.potentialFocus,1)
  assert.equal(spent.potentialNet,p.net)
  assert.equal(spent.net,0)
})

test('pincer and focus require local cooperation and stay distinct across opposing factions',t=>{
  const {g,add}=board(t,{races:[0,4,2]})
  const a=add(14,9,'infantry'),v=add(14,10,'tidelance',1)
  const b=add(14,11,'infantry'),other=add(15,9,'infantry',2)
  const healer=add(13,8,'priest')
  const x=checked(g),p=at(x,a,v)
  assert.ok(p.forward.tactics.some(t=>t.name==='两面夹击'))
  assert.ok(p.forward.counter.tactics.some(t=>t.name==='腹背受敌'))
  assert.ok(p.forward.focus>=2)
  assert.equal(p.reverse.focus,1)
  assert.equal(at(x,a,other).reverse.focus,1)
  assert.ok(x.own.find(t=>t.id===a.id).healers.includes(healer.id))
  b.acted=true
  const spent=at(matrix(M,g.view()),a,v)
  assert.equal(spent.forward.focus,p.forward.focus-1)
  assert.equal(spent.forward.net,p.forward.net)
})

test('gear, capped damage, a Phoenix trigger and a non-retaliating ranged attack',t=>{
  const {g,add}=board(t)
  const a=add(14,7,'archer',0,{gear:'keenlens'}),v=add(14,10,'tidelance',1,{hp:1})
  const first=at(matrix(M,g.view()),a,v)
  assert.equal(first.forward.counter,null)
  assert.equal(first.forward.taken,0)
  assert.ok(first.forward.kill>.9&&first.forward.dealt<=1)
  v.gear='phoenix'
  const x=checked(g),p=at(x,a,v)
  assert.equal(x.foes.find(u=>u.id===v.id).gearName,M.items.phoenix.name.zh)
  assert.equal(x.own.find(u=>u.id===a.id).gearName,M.items.keenlens.name.zh)
  assert.equal(p.forward.kill,0)
  assert.equal(p.forward.enemyRevive,first.forward.kill)
  assert.equal(p.reverse.reason,'range')
})

test('active attack skills obey public SP, range and preview odds in both directions',t=>{
  const {g,add}=board(t)
  const a=add(14,7,'infantry',0,{learned:['cometfall']}),b=add(14,10,'tidelance',1,{learned:['skybolt']})
  const v=g.view(),x=checked(g),p=at(x,a,b)
  const preview=M.skillPreview(v,a.id,'cometfall',b.id)
  assert.equal(p.forward.action.kind,'skill')
  assert.equal(p.forward.attack.skill,'cometfall')
  assert.equal(p.forward.attack.spCost,preview.spCost)
  assert.equal(p.forward.dealt,preview.expected)
  assert.equal(p.forward.kill,preview.killChance)
  assert.equal(p.forward.counter,null)
  assert.equal(p.reverse.attack.skill,'skybolt')
  assert.equal(p.reverse.dealt,M.skillPreview({...v,side:1},b.id,'skybolt',a.id).expected)
  assert.ok(x.own.find(u=>u.id===a.id).skills.includes(M.skills.cometfall.name.zh))
  a.sp=0
  assert.equal(at(matrix(M,g.view()),a,b).forward.reason,'range')
  a.sp=preview.spCost
  assert.ok(g.act(p.forward.action))
})

test('a neutral treasure guardian retaliates immediately but independently threatens only marked aggressors',t=>{
  const {g,add}=board(t)
  const guard=M.wildUnits(g.view())[0],{x,y,z}=guard
  const a=add(x,y-1,'infantry',0,{z,learned:['cometfall']})
  const b=add(x,y+1,'infantry',0,{z})
  const data=checked(g),unit=data.foes.find(v=>v.id===guard.id)
  assert.ok(unit.wild&&unit.guard&&unit.id<0)
  assert.equal(unit.phase,'waiting')
  const first=at(data,a,guard)
  assert.equal(first.forward.action.kind,'encounter')
  assert.equal(first.forward.action.decline,true)
  assert.equal(first.reverse.reason,'waiting')
  assert.ok(first.forward.taken>0)
  const expected=M.wildInfo(g.view(),guard.wild,a.id).previews[first.forward.action.attack]
  assert.equal(first.forward.taken,M.exchangeOdds(a,guard,expected).taken)
  const saved=g.snapshot()
  assert.ok(g.act(first.forward.action))
  g.restore(saved)
  Object.assign(g.s.wild[guard.wild],{phase:'angry',aggressors:[a.id]})
  const angry=checked(g)
  assert.equal(at(angry,a,guard).reverse.reason,'guard')
  assert.ok(at(angry,a,guard).reverse.potential)
  assert.equal(at(angry,b,guard).reverse.reason,'unmarked')
})

test('an unknown ray never reads hidden tiles, neutral strength or an unseen ally of the target',t=>{
  const {g,add}=board(t)
  const a=add(14,7,'archer'),b=add(14,10,'archer',1),hidden=add(14,9,'infantry',1)
  const v=g.view(),map=M.mapOf(v),m=map.layers[0],mask=Array(m.w*m.h).fill('0')
  const post=M.wildUnits(v)[0]
  for(const p of [hidden,post])mask[p.y*m.w+p.x]='1'
  const s={...v,fog:[mask.join('')]}
  const ref=matrix(M,s)
  const p=at(ref,a,b)
  assert.equal(p.sight,null)
  assert.equal(p.forward.reason,'unknown')
  assert.equal(p.reverse.reason,'unknown')
  assert.ok(!ref.foes.some(u=>u.id===hidden.id||u.id===post.id))
  const denied=()=>assert.fail('private state or covered cell read')
  const tiles=m.tiles.map((row,y)=>new Proxy([...row],{get(row,x){
    if(mask[y*m.w+Number(x)]==='1')denied()
    return row[x]
  }}))
  const engine={...M,mapOf:()=>({...map,layers:[{...m,tiles}]}),moves:denied,act:denied}
  Object.defineProperty(s.units.find(t=>t.id===hidden.id),'hp',{get:denied})
  for(const key of ['hp','phase'])Object.defineProperty(s.wild[post.wild],key,{get:denied})
  assert.deepEqual(matrix(engine,s),ref)
})

test('a known mountain blocks a shot; a visible alternative hex ray remains sufficient',t=>{
  const {g,add}=board(t)
  const a=add(14,7,'archer'),b=add(14,10,'archer',1)
  const v=g.view(),map=M.mapOf(v),m=map.layers[0],tiles=m.tiles.slice()
  tiles[8]=tiles[8].slice(0,14)+'m'+tiles[8].slice(15)
  const engine={...M,mapOf:()=>({...map,layers:[{...m,tiles}]})}
  assert.equal(at(matrix(engine,v),a,b).forward.reason,'blocked')
  a.x=13
  const j=9*m.w+13,fog=['0'.repeat(j)+'1'+'0'.repeat(m.w*m.h-j-1)]
  const p=at(matrix(M,{...g.view(),fog}),a,b)
  assert.equal(p.sight,true)
  assert.equal(p.forward.legal,true)
})

test('a prepared defender can strike first and prevent any outgoing damage on a fatal hit',t=>{
  const {g,add}=board(t)
  const a=add(14,9,'rider',0,{hp:1}),b=add(14,10,'tidelance',1,{acted:true})
  const {forward:f}=at(checked(g),a,b)
  const odds=M.preview(g.view(),a.id,b.id,f.action.attack)
  assert.equal(f.first,odds.first.zh)
  assert.equal(f.first,'列阵拒冲')
  assert.ok(f.loss>.8)
  assert.ok(f.dealt<M.expected(odds.attacker)*.25)
  assert.equal(f.dealt,M.exchangeOdds(a,b,odds).dealt)
})

test('four rotated seats keep distinct IDs, including stable neutral IDs outside player armies',t=>{
  const g=open({seed:135,size:3,races:[0,4,2,3]})
  t.after(()=>g.dispose())
  const seen=new Set()
  let guards
  for(let seat=0;seat<4;seat++){
    assert.equal(g.side,seat)
    // The host builds each seat's neutral layout before stripping the
    // scenario seed. wild.js caches species on first access per map object.
    M.wildUnits(g.s)
    const publicFrame=g.view()
    publicFrame.config.seed=0
    const x=checked(g)
    assert.deepEqual(matrix(M,publicFrame),x)
    assert.equal(x.own.length,6)
    for(const u of x.own){
      assert.equal(u.side,0)
      assert.ok(!seen.has(u.id))
      seen.add(u.id)
    }
    const wild=x.foes.filter(u=>u.wild).map(u=>[u.id,u.type,u.hp])
    guards??=wild
    assert.deepEqual(wild,guards)
    assert.equal(x.foes.filter(u=>!u.wild).length,18)
    g.act({kind:'end'})
  }
  assert.equal(seen.size,24)
})

for(const [i,offset,actor,target] of [[1,410,35,24],[16,360,34,18]])test('training 7-'+i+' matrix commands are individually executable after restoring the public prefix',t=>{
  const f=join(root,'training/mistvale/evolution/river/stage-000007/search/'+i+'.json.gz')
  if(!existsSync(f))return t.skip('Training prefix not installed')
  const {row}=packed(f),g=open(row.config)
  t.after(()=>g.dispose())
  for(const [k,r,a] of row.trace.slice(0,offset)){
    assert.equal(g.side,k)
    assert.equal(g.s.round,r)
    g.act(a)
  }
  assert.equal(g.side,row.seat)
  const x=checked(g),saved=g.snapshot()
  assert.equal(x.pairs.find(p=>p.a===actor&&p.b===target).forward.reason,'range')
  let count=0
  for(const {forward} of x.pairs)if(forward.legal){
    g.restore(saved)
    assert.ok(g.act(forward.action))
    count++
  }
  t.diagnostic(x.pairs.length+' pairs, '+count+' legal attacks')
})
