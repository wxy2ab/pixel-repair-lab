import test from 'node:test'
import assert from 'node:assert/strict'
import {menu,transition} from '../scripts/mistvale-evolution-inlet-ground-trio-policy.mjs'
import {drive,stopMove,offers} from '../scripts/mistvale-evolution-inlet-ground-trio-march.mjs'
import {check} from '../scripts/mistvale-evolution-inlet-ground-trio-chase.mjs'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {root,parent} from '../scripts/mistvale-evolution-inlet-ground-trio-play.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {verifyTrace} from '../scripts/mistvale-evolution-inlet-archive-source.mjs'
import {difference} from '../scripts/mistvale-evolution-inlet-pending-wave.mjs'

const [slow,early]=menu(true)
const x={army:14,full:true,foes:15,round:12,contact:0,nearest:16,nearby:7}
test('turning points distinguish a visible retreat, enemy contact and the release deadline',()=>{
  assert.equal(transition(x,slow,20),'weakened')
  assert.equal(transition({...x,full:false},slow,20),'gather')
  assert.equal(transition({...x,full:false,contact:6},slow,20),'crossfire')
  assert.equal(transition({...x,round:15},early,15),'pursue')
  assert.equal(transition({...x,round:15},slow,15),'gather')
  assert.equal(transition({...x,nearest:9},slow,15),'intercept')
})
test('prioritize local danger even with a high historical enemy count',()=>{
  for(const q of [...menu(true),...menu(false)]){
    assert.ok(q.until>q.start)
    assert.equal(transition({...x,exposed:true},q,50),'intercept')
    assert.equal(transition({...x,army:7,round:q.start},q,50),'gather')
  }
})
test('no hidden context, no spending on a safe live board before the starting turn',()=>{
  const s={round:1},answer={next:()=>({kind:'end'})}
  let n=0
  const turn=drive(slow)({moves:assert.fail,routes:assert.fail,explored:assert.fail},{},v=>{assert.equal(v,s);n++;return answer},assert.fail)
  assert.equal(turn(s),answer)
  assert.equal(n,1)
})
test('staging limits premature sorties without concealing movement or changing a legal refill',()=>{
  const M={distance:(a,b)=>Math.abs(a.x-b.x)},b={lord:{x:2}}
  assert.equal(stopMove(M,b,{kind:'move',x:9},3),true)
  assert.equal(stopMove(M,b,{kind:'move',x:4},3),false)
  assert.equal(stopMove(M,b,{kind:'use',item:'tailwind'},0),false)
  for(const flag of [true,false]){
    const [a,z]=offers(flag)
    assert.equal(a.role,z.role)
    assert.ok(a.until<z.until&&a.radius!==z.radius)
  }
})
test('late pursuit starts only in full view after one rival has dropped out',()=>{
  const troops=(n,side)=>Array.from({length:n},(_,i)=>({type:i?'bow':'leader',side,hp:20}))
  const v={round:15,units:[...troops(10,0),...troops(9,1)]}
  assert.equal(check({...v,fog:true},1),undefined)
  assert.equal(check({...v,units:[...v.units,...troops(1,2)]},1),undefined)
  assert.equal(check(v,1.3),undefined)
  assert.deepEqual(check(v,1),{army:10,opponents:9,round:15})
})
test('sealed search cohort retains every failure and counts the repeated chase once',()=>{
  const sources=[
    ['5ffefef3f4bc24607122ceec862b1dc1205ebf96be9ee554bbf9283f951503d2',1,'20f07b7eef27761ec1feca9d7c856548bb7ceac9ef6b27a5e95dc726b8c48f5b'],
    ['dd7a4fdffe355404f61ed7f899e02fe9797fc957f89a5f80ea7109396fe555bb',4,'3a86d4b0afeecc20deec47d1d7d544b3cf7d413c42ab78e22c625ab792c8d7c4'],
    ['f590af782a6b2010badb58b1d714cf488f6925a2a72c74d1a1b5227834f473ad',2,'d302bb08c1504d1560e3bc25d49018506b35cda414471751a164980070d447e7']
  ]
  const seen=new Set(),wins=[]
  let old
  for(const [revision,limit,stamp] of sources){
    const dir=join(root,revision),p=get(dir,'plan'),key=digest(p)
    let chain=key
    assert.deepEqual([p.parent,p.revision,p.split],[parent,revision,'search'])
    for(let n=1;n<=limit;n++){
      const t=get(dir,'page-'+n),{map,seat,combat}=p.jobs[(n-1)%p.jobs.length]
      assert.deepEqual([t.chain,t.i,t.seat],[chain,map.i,seat])
      const {one,link}=verified(join(dir,''+t.i),key,map,seat,t.arm)
      verifyTrace(one.data)
      assert.deepEqual([t.link,t.y,t.recomputed,one.data.combat],[link,terminal(one.data,seat),t.y.win,combat])
      if(t.arm==='march-1'&&t.i===432604)old=one.data.trace
      if(t.continuation)assert.deepEqual(difference(one.data.trace,old),t.continuation.branch)
      if(t.arm==='chase-1')assert.equal(t.continuation.branch,null)
      if(t.y.win)wins.push([t.i,seat,t.arm,t.y.rounds,t.y.losses])
      seen.add(t.i+'/'+seat+'/'+t.y.hash)
      chain=digest(t)
    }
    assert.equal(chain,stamp)
    if(limit>1)assert.equal(get(dir,'sealed-'+limit).chain,stamp)
  }
  assert.equal(seen.size,6)
  assert.deepEqual(wins,[[432580,2,'march-1',30,32],[432604,1,'chase-0',20,30]])
})
