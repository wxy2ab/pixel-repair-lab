// Public memory fixtures with the engine's real scalar exchange law.
// The last test uses the native hot-seat board, orders and previews too.
import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {build} from 'esbuild'
import {M} from '../scripts/mistvale-v136-forks.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {focus,finish} from '../scripts/mistvale-evolution-inlet-lance-osprey-focus.mjs'

const eq=assert.deepEqual
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,x+' vs '+y)
const hit=(damage,chance=100,strikes=1)=>({damage,chance,strikes,reach:3})
function fixture(quote,n=2){
  const units=Array.from({length:n+1},(_,i)=>({id:i+1,type:'archer',side:+(i===n),
    hp:10,max:10,x:i,y:0,z:0,mp:1,acted:false,weapons:[hit(1)]}))
  const v={round:3,side:0,phase:'playing',units}
  const shooters=units.slice(0,-1),target=units.at(-1)
  const P={exchangeOdds:M.exchangeOdds,stats:u=>({hp:u.max,attacks:u.weapons}),
    distance:()=>2,preview:(s,id,t,index)=>quote(s,s.units.find(u=>u.id===id),s.units.find(u=>u.id===t),index)}
  return {P,v,shooters,target,run:()=>focus(P,v,target,shooters)}
}

test('a fatal first counter removes support before the second preview',()=>{
  const {run,v,shooters}=fixture((s,u,t)=>{
    if(u.id===1)return {attacker:hit(6),defender:hit(5,50),first:true}
    const first=s.units.find(x=>x.id===1)
    if(first?.acted)eq(first.mp,0)
    return {attacker:hit(t.hp===4?4:!first?6:first.acted&&!first.gear&&first.hp===5?10:1)}
  })
  shooters[0].hp=5
  const before=structuredClone(v)
  const q=run()
  eq(q.action,{kind:'attack',id:1,target:3,attack:0})
  near(q.kill,.5);near(q.loss,.5);near(q.taken,2.5);near(q.damage,8)
  near(q.firstKill,0);near(q.follow,1)
  eq(v,before)
  shooters[0].gear='phoenix'
  const revived=run()
  near(revived.kill,1);near(revived.loss,0);near(revived.revive,.5)
  eq(shooters[0].gear,'phoenix')
})

test('a hostile plume consumes the first lethal exchange and resets at half HP',()=>{
  const {run,target}=fixture((s,u,t)=>({attacker:hit(t.gear?12:5,100,3)}))
  target.hp=3;target.gear='phoenix'
  const q=run()
  near(q.firstKill,0);near(q.kill,1);near(q.enemyRevive,1);near(q.damage,8)
  eq([target.hp,target.gear],[3,'phoenix'])
})

test('the second attacker adapts to a hit or a miss instead of firing at mean HP',()=>{
  const {run,P,v,target,shooters}=fixture((s,u,t)=>({
    attacker:u.id===1?hit(5,50):u.id===2?hit(t.hp===5?5:2):hit(10,40)
  }),3)
  const q=run()
  eq(q.action.id,1);near(q.kill,.7);near(q.damage,7)
  eq(q.partners.sort((a,b)=>a.id-b.id),[{id:2,p:.5},{id:3,p:.5}])
  shooters[0].acted=true
  eq(finish(P,v,target,shooters).id,3)
  target.hp=5
  eq(finish(P,v,target,shooters).id,2)
  v.units=v.units.filter(u=>u.id!==target.id)
  eq(finish(P,v,target,shooters),null)
})

test('every weapon of the top four is considered, and a dead target gets no follow-up',()=>{
  const {run,shooters,P,v,target}=fixture((s,u,t,i)=>({attacker:u.weapons[i]}),5)
  for(const u of shooters)u.weapons=[hit(u.id)]
  shooters[0].weapons.push(hit(10))
  const q=run()
  eq([q.action.id,q.action.attack,q.firstKill,q.follow,q.pool.length],[1,1,1,0,4])
  assert.ok(!q.pool.includes(2))
  eq(focus(P,v,target,[shooters[0],shooters[0]]),null)
  for(const u of shooters.slice(1))u.acted=true
  eq(run(),null)
})

test('hidden units and terrain cannot grant a shot or a support bonus',()=>{
  const {P,v,target,shooters,run}=fixture((s,u)=>{
    assert.ok(!s.units.some(t=>t.hidden))
    return {attacker:hit(5)}
  })
  v.units.push({hp:1,hidden:true,side:1,id:123})
  v.fog=true
  P.explored=(_,p)=>!p.hidden
  P.mapOf=()=>({w:4,h:1,tiles:['....']})
  P.sight=()=>true
  eq(run().kill,1)
  target.hidden=true
  eq(run(),null)
  target.hidden=false
  P.sight=()=>false
  eq(run(),null)
  P.sight=()=>true
  shooters[0].guard={}
  eq(run(),null)
})

test('native public board and offline bundle choose the same executable attack without rolls',async()=>{
  const result=await build({entryPoints:['scripts/mistvale-evolution-inlet-lance-osprey-focus.mjs'],
    bundle:true,platform:'browser',format:'iife',globalName:'pair',target:'es2022',minify:true,
    write:false,metafile:true})
  eq(Object.values(result.metafile.outputs)[0].imports,[])
  const code=result.outputFiles[0].text
  assert.doesNotMatch(code,/node:|\b(?:require|process|fetch|seed|rng|document|traceHash|winner|workerData)\b|Math\.random/)
  const web=new Script(code+'\n;pair').runInNewContext({})
  const game=open({seed:76,sides:2,size:2,races:[0,0],fog:'off'})
  try{
    const positions={1:[1,8],2:[20,3],3:[21,3],6:[19,3],7:[20,2]}
    game.s.units=game.s.units.filter(u=>positions[u.id])
    for(const u of game.s.units)[u.x,u.y]=positions[u.id]
    const v=game.view(),foe=v.units.find(u=>u.side===1),shooters=v.units.filter(u=>!u.side&&u.id!==1)
    const fail=()=>assert.fail('No private input')
    Object.defineProperty(v,'rng',{get:fail,enumerable:false})
    Object.defineProperty(v.config,'seed',{get:fail,enumerable:false})
    const before=JSON.stringify(v),q=focus(M,v,foe,shooters)
    assert.ok(q&&q.kill>0&&q.kill<=1&&q.loss>=0&&q.loss<=2)
    eq(JSON.parse(JSON.stringify(web.focus(M,v,foe,shooters))),q)
    eq(JSON.stringify(v),before)
    const a=q.action,duel=M.preview(v,a.id,a.target,a.attack)
    const o=M.exchangeOdds(v.units.find(u=>u.id===a.id),foe,duel)
    near(o.kill,q.firstKill);near(o.loss,q.firstLoss)
    assert.ok(game.act(a))
    eq(game.s.phase,'playing')
    const live=game.view(),second=finish(M,live,foe,shooters)
    assert.ok(second&&second.id!==a.id&&game.act(second))
  }finally{game.dispose()}
})
