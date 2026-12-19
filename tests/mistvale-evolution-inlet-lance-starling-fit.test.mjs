// Synthetic, in-memory labels only. Never open an archive or start a match.
import assert from 'node:assert/strict'
import test from 'node:test'
import {methods,simulate} from '../scripts/mistvale-evolution-inlet-lance-starling-pay.mjs'
import {meter} from '../scripts/mistvale-evolution-inlet-lance-starling-study.mjs'
import {correction,reorder} from '../scripts/mistvale-evolution-inlet-lance-starling-correct.mjs'
import {empty,learn,player,rank} from '../scripts/mistvale-evolution-inlet-lance-starling-learn.mjs'
import {arms,entries,features,routes,start} from '../scripts/mistvale-evolution-inlet-lance-starling-policy.mjs'
import {pack,outcome,report} from '../scripts/mistvale-evolution-inlet-lance-starling-stats.mjs'
import * as pair from '../scripts/mistvale-evolution-inlet-lance-starling-pairs.mjs'
import * as command from '../scripts/mistvale-evolution-inlet-lance-starling-command.mjs'
import {rotate} from '../scripts/mistvale-evolution-inlet-lance-starling-loop.mjs'

const eq=assert.deepEqual
const terminal=(seat,winner=0,fields={})=>({winner,win:seat===winner,timeout:winner===null,
  hash:'native-control',actions:100,losses:10+seat,rounds:30,...fields})
const panel=(list=['base','base','base'])=>list.map((incumbent,seat)=>({
  seat,incumbent,b:incumbent==='base'?terminal(seat):terminal(seat,0,{actions:100+seat,hash:'inc-'+seat}),
  rank:arms.filter(a=>a!==incumbent).map(arm=>({arm,cost:100,value:1/(seat+1)}))
}))
function censored(actions){
  return new Proxy({actions},{get(v,k){assert.equal(k,'actions','unpaid terminal field');return v.actions}})
}
const fail=()=>assert.fail('unexpected label read')
const obs=values=>new Proxy(values,{get:(t,k)=>t[k]??0})
function view(incumbent='base',n=3){
  return {incumbent,c:{n,goal:'leaders',first:1,city:0,slots:1,rich:2,size:3,train:1,build:1,trade:1,race:0},
    x:obs({army_n:6,army_hp:200,shop_income:5,shop_gold:30,knownSides:0}),
    now:obs({army_n:8,army_hp:260,shop_income:7,shop_gold:10,knownSides:1})}
}

test('all four allocators meter individual parent lengths and never spend an arm twice',()=>{
  eq(methods,['serial','share','price','rescue'])
  for(const list of [['line','guild','base'],['line','guild','guild','line']]){
    const parents=panel(list),before=structuredClone(parents)
    const labels=parents.map(({seat})=>entries(arms,a=>a==='base'?terminal(seat):
      terminal(seat,0,{hash:a+seat,actions:157})))
    for(const mode of methods){
      const r=simulate(parents,mode,meter(labels,parents))
      const cap=parents.reduce((s,t)=>s+2*t.b.actions,0)
      eq([r.cap,r.spent,r.calls.reduce((s,t)=>s+t.paid,0)],[cap,cap,cap])
      const seen=new Set()
      for(const c of r.calls){
        assert.notEqual(c.arm,parents[c.seat].incumbent)
        const id=c.seat+'/'+c.arm
        assert.ok(!seen.has(id));seen.add(id)
        if(c.cap){
          eq(c,r.calls.at(-1))
          assert.ok(!Object.hasOwn(r.rows[c.seat].results,c.arm))
        }else eq(r.rows[c.seat].results[c.arm],labels[c.seat][c.arm])
      }
      if(mode==='serial')eq(r.shared,0)
    }
    eq(parents,before)
  }
})

test('an incomplete common game consumes only actions, grants no free control or learner labels',()=>{
  const parents=panel(['guild','guild','guild']),cap=606
  const read=meter(parents.map(()=>({base:censored(cap+1)})),parents)
  assert.throws(()=>read.control(1,0),/Unpaid/)
  const r=simulate(parents,'price',read)
  eq(r.calls,[{seat:0,arm:'base',paid:cap,cap:true}])
  eq(r.rows.map(t=>t.results),[{},{},{}])
  assert.throws(()=>read.control(1,0),/Unpaid/)
  const s=empty(),vs=parents.map(()=>view('guild'))
  learn(s,vs,vs.map(v=>routes(player(s),v)),r.rows)
  eq([s.labels,s.boards,s.dry,s.credit.keep.n],[0,1,1,3])
})

test('one identical paid trajectory shares seat-specific losses, even at exact cap',()=>{
  const parents=panel(['guild','guild','guild'])
  const ys=parents.map(({seat})=>({base:terminal(seat,2,{actions:606})}))
  const r=simulate(parents,'share',meter(ys,parents))
  eq([r.spent,r.shared,r.calls.map(c=>c.paid)],[606,2,[606,0,0]])
  eq(r.rows.map(t=>t.results.base.losses),[10,11,12])
  eq(r.rows.map(t=>t.hits),[0,0,1])
  for(const field of ['hash','rounds','actions','winner']){
    const broken=structuredClone(ys)
    broken[1].base[field]=field==='winner'?0:42
    assert.throws(()=>simulate(parents,'share',meter(broken,parents)),/Unrelated control/)
  }
})

test('an already-paid base is shared once, price and rescue break ties differently',()=>{
  const parents=panel(['base','guild','line'])
  const ys=parents.map(({seat})=>entries(arms,a=>a==='base'?terminal(seat):censored(999)))
  for(const mode of ['price','rescue']){
    const r=simulate(parents,mode,meter(ys,parents))
    eq(r.calls.slice(0,2).map(t=>[t.arm,t.from,t.paid]),[['base',0,0],['base',0,0]])
    eq([r.calls.at(-1).seat,r.calls.at(-1).cap],[mode==='price'?0:1,true])
  }
})

test('an inconsistent charge, broken rank or malformed terminal is rejected',()=>{
  const parents=panel()
  for(const alt of [{cost:1},{cost:10,y:terminal(0)},{cost:601,y:terminal(0,0,{actions:601})},
    {cost:100,y:terminal(0,0,{timeout:true})},{cost:100,y:terminal(0,0,{losses:-1})}]){
    assert.throws(()=>simulate(parents,'serial',{pay:()=>alt}),/Invalid/)
  }
  parents[0].rank[2]=parents[0].rank[0]
  assert.throws(()=>simulate(parents,'serial',{pay:fail}),/Invalid alternatives/)
})

test('only strict Pareto wins replace the current winner and repeated advances count separately',()=>{
  const parents=panel()
  const ys=parents.map(({seat})=>entries(arms,a=>terminal(seat,0,{actions:10,hash:a+seat})))
  for(const [arm,rounds,losses] of [['guild',28,10],['line',27,11],['caravan',28,9]]){
    Object.assign(ys[0][arm],{rounds,losses})
  }
  ys[0].foundry=terminal(0,1,{actions:10,rounds:1,losses:0})
  const r=simulate(parents,'serial',meter(ys,parents))
  eq([r.rows[0].bestArm,r.rows[0].hits],['caravan',2])
  eq(pack(r.rows,r.cap,r.spent),{hits:1,rescued:0,polished:1,again:1,spent:120,cap:600})
})

test('reserved prices leave old ranking intact and audit buys unique missing choices only',()=>{
  const [t]=panel(),before=structuredClone(t.rank),q=reorder(t.rank,'line')
  eq([q[0].arm,t.rank],['line',before])
  const paid=[{...t,results:{guild:terminal(0)}}],picks=[{a:'line',b:'line',c:'guild',d:'base'}]
  eq(correction('reserve',[],paid,picks,fail).extra,[])
  const r=correction('audit',[],paid,picks,(s,a)=>{
    eq([s,a],[0,'line']);return terminal(s,1,{actions:32})
  })
  eq(r.extra,[{seat:0,arm:'line',cost:32}])
  eq(Object.keys(paid[0].results),['guild'])
})

test('learning separates early and shared-prefix features, observes only paid choices and freezes player copies',()=>{
  const s=empty(),vs=[view(),view(),view()],picks=vs.map(v=>routes(player(s),v))
  picks[1].window='guild';picks[1].opening='foundry'
  const paid=panel().map(t=>({...t,hits:0,results:{}}))
  paid[1].results={guild:terminal(1,1),caravan:terminal(1,0,{actions:45})}
  paid[1].hits=1
  learn(s,vs,picks,paid)
  eq([s.labels,s.boards,s.dry,s.credit.window.saved,s.credit.opening.n],[2,1,0,1,2])
  eq([Object.keys(s.early),Object.keys(s.late)],[['caravan'],['guild']])
  eq(s.late.guild.w.length,s.early.caravan.w.length+6)
  assert.ok(s.hit['rescue/guild'].w[0]>0&&s.cost.caravan.w[0]<0)
  const p=player(s),copy=structuredClone(p)
  eq(p.pick,'window')
  s.late.guild.w.fill(99)
  eq(p,copy)
  assert.throws(()=>learn(s,vs,picks,paid.slice().reverse()),/Unsealed/)
})

test('production openings never consult R5, guards require support and defer only on a shared prefix',()=>{
  const v=view(),p=player(empty())
  const head=(z,w,n=16)=>({n,w:z.map((_,j)=>j?0:w)})
  p.early.caravan=head(features(v),.06,15)
  p.late.line=head(features(v,v.now),.1)
  eq(routes(p,v).mixed,'line')
  p.early.caravan.n++
  eq(routes(p,v),{keep:'base',window:'line',opening:'caravan',mixed:'caravan',guarded:'line',auto:'base'})
  Object.defineProperty(v,'now',{get:fail})
  eq(start(p,v,'mixed'),'caravan')
  const alt=view('foundry')
  Object.defineProperty(alt,'now',{get:fail})
  eq(rank(empty(),alt,terminal(1),1).map(t=>t.arm),['guild','line','caravan','base'])
})

test('after a dry streak, exploration rotates to the least observed alternative on just one seat',()=>{
  const s=empty(),v=view(),b=terminal(1)
  const inputs=panel().map(t=>({...t,hits:0,results:{}})),vs=[v,v,v]
  inputs[1].results.guild=terminal(1,0)
  learn(s,vs,vs.map(u=>routes(player(s),u)),inputs)
  // Make the most observed arm win normal ranking by a wide margin.
  const h=s.hit['rescue/guild']
  h.w.fill(0);h.w[0]=.6
  s.boards=6;s.dry=4
  const before=structuredClone(s),a=rank(s,v,b,0)
  eq([a.length,a.at(-1).arm],[4,'guild'])
  eq(s,before)
  const clone=structuredClone(s);clone.dry=0
  eq(rank(clone,v,b,0)[0].arm,'guild')
  eq(rank(s,v,b,1),rank(clone,v,b,1))
})

const stats={keys:[],mean:[],scale:[]}
test('each pair needs both outcomes, receives map weights and uses Pareto as a win tiebreak',()=>{
  const q=pair.create(stats),v=view('base',4),better=terminal(0,0,{rounds:29})
  pair.teach(q,{...v,now:null},{base:better,guild:terminal(0)})
  pair.teach(q,v,{base:better})
  eq(Object.values(q.heads).map(h=>h.count),[0,0,0])
  pair.teach(q,v,{base:better,guild:terminal(0)})
  eq(Object.values(q.heads).map(h=>h.count),[.75,0,0])
  assert.ok(q.heads['base/guild'].w[0]>0)
  const p=pair.freeze(q),copy=structuredClone(p)
  pair.teach(q,v,{base:terminal(0,null),guild:terminal(0,1)})
  assert.ok(q.heads['base/guild'].w[0]<0)
  eq(p,copy)
})

test('head-to-head reversal, pooled disagreement, and ineligible windows all retain their defined fallback',()=>{
  const p={...stats,w:{'base/guild':[-.4],'base/line':[-.2],'guild/line':[-.8]},mode:'agree'}
  eq(pair.choices(p,view()),{pair:'guild',pool:'line',agree:'base'})
  eq(pair.route(p,view()),'base')
  eq(pair.choices(p,view('guild')).pair,'line')
  eq(pair.choices(p,view('base',2)),{pair:'base',pool:'base',agree:'base'})
  eq(pair.route({...p,mode:'pool'},view('foundry')),'foundry')
  p.w['base/guild']=[.3]
  p.w['guild/line']=[.2]
  eq(pair.choices(p,view('guild')).pair,'base')
})

test('map totals retain timeouts, same-trace choices and within-map rescue/loss cancellation',()=>{
  const parents=panel(),ys=parents.map(({seat})=>({base:terminal(seat),guild:terminal(seat)}))
  ys[0].guild=terminal(0,null,{hash:'timeout'})
  ys[1].guild=terminal(1,1,{hash:'saved'})
  const score=outcome(parents,parents.map(()=>({keep:'base',auto:'guild'})),ys,['base','base','base'])
  eq(score.play.auto,{wins:1,saved:1,lost:1,timeout:1,changed:2})
  const search=entries(methods,()=>({hits:1}))
  const r=report([{n:3,search,...score}])
  eq([r.seats,r.rescues,r.playVsKeep],[3,1,{net:0,lo:0,hi:0,better:0,worse:0}])
})

test('contact scheduling rotates independently by seat count, goal, and availability of town actions',()=>{
  const counts={}
  const next=(players=3,victory='leaders',actions=1)=>rotate({players,config:{victory,townLimits:{actions}}},counts)
  eq([next(),next(2),next(4),next(3,'eliminate'),next(3,'leaders',0),next(),next(),next()],[0,null,0,0,0,1,2,0])
})

test('contact learning respects rule boundaries, explores after misses and ignores truncated wins',()=>{
  const m=command.create(),b=terminal(1),f={n:3,leaders:1,fronts:2,near:1,crew:10,guards:2}
  const y={isolate:b,shield:terminal(1,1),crown:b}
  for(let i=0;i<3;i++)command.learn(m,f,b,y,'isolate')
  eq([command.play(m,f),command.play(m,{...f,leaders:0}),command.play(m,null)],['shield','base','base'])
  eq(command.queue(m,f,b)[0],'isolate')
  command.learn(m,f,b,y,'isolate')
  eq(command.queue(m,f,b)[0],'shield')
  command.learn(m,f,b,y,'shield')
  eq([m.leaders.dry,m.leaders.explore,m.eliminate.maps],[0,2,0])
  const q=command.replay(b,{isolate:b,shield:censored(101),get crown(){return fail()}},['isolate','shield','crown'])
  eq([q.spent,q.hits,q.path.at(-1)],[200,[],{a:'shield',bill:100,done:false}])
})
