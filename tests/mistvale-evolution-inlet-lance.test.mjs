import assert from 'node:assert/strict'
import test from 'node:test'
import {assign,windowOf,ready} from '../scripts/mistvale-evolution-inlet-lance-contact.mjs'
import {force,target,variants,player} from '../scripts/mistvale-evolution-inlet-lance-policy.mjs'
import {supply,waves,surge,plans} from '../scripts/mistvale-evolution-inlet-lance-bank.mjs'

const eq=assert.deepEqual
const value=xs=>xs.reduce((total,x)=>total+x.value,0)
const offer=(id,key,value,attack=0)=>({id,key,value,attack})
// Independent oracle: wait or take any unoccupied tile for this soldier.
function optimum(rows,i=0,used=new Set()){
  if(i===rows.length)return 0
  let best=optimum(rows,i+1,used)
  for(const t of rows[i])if(!used.has(t.key)){
    used.add(t.key)
    best=Math.max(best,t.value+optimum(rows,i+1,used))
    used.delete(t.key)
  }
  return best
}
test('rectangular assignments agree with exhaustive search, including ties, holes and holds',()=>{
  eq(assign([]),[])
  eq(assign([[],[],[]]),[])
  const alphabet=[null,-1,1,3]
  for(const [height,width] of [[1,4],[2,3],[3,2],[4,1]]){
    for(let mask=0;mask<alphabet.length**(height*width);mask++){
      let code=mask
      const rows=Array.from({length:height},(_,id)=>{
        const options=[]
        for(let key=0;key<width;key++){
          const cost=alphabet[code%alphabet.length]
          code=Math.floor(code/alphabet.length)
          if(cost!==null)options.push(offer(id,key,cost))
        }
        return options
      })
      const result=assign(rows)
      assert.equal(value(result),optimum(rows),'matrix '+height+'x'+width+' #'+mask)
      assert.equal(new Set(result.map(t=>t.key)).size,result.length)
      assert.equal(new Set(result.map(t=>t.id)).size,result.length)
      assert.ok(result.every((t,i)=>rows[t.id].includes(t)&&t.value>0&&(!i||result[i-1].value>=t.value)))
    }
  }
})
test('a contested hex can displace a greedy shot and only the strongest duplicate weapon counts',()=>{
  const a=offer(0,'x',10),b=offer(0,'y',9,2),c=offer(1,'x',8)
  const rows=[[a,offer(0,'y',4),b,offer(0,'y',6,1)],[c],[offer(2,'z',0)]]
  const before=structuredClone(rows)
  eq(assign(rows),[b,c])
  eq(rows,before)
  for(const score of [Infinity,-Infinity,NaN])assert.throws(()=>assign([[offer(1,'x',score)]]),/Invalid offer/)
})

const distance=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y),Math.abs(a.x-b.x+a.y-b.y))
const soldier=(id,x,extra={})=>({id,x,y:0,type:'bow',side:0,hp:10,mp:0,...extra})
const enemy=(id,x,side=1,y=0)=>soldier(id,x,{y,side,type:'leader'})
const invalid=()=>[{acted:true},{guard:true},{transport:{}},{z:1},{type:'leader'},{hp:0}]
  .map((fields,i)=>soldier(20+i,4,fields))
const stats=(reach=1,attacks=[{reach,damage:9,strikes:1}])=>({mp:3,hp:10,reach,attacks})
const cell=(x,y=0)=>({x,y,cost:1,z:0,path:[{x,y}]})
function combat(override={}){
  return {
    distance,preview:()=>true,wildAt:()=>false,defensePreview:()=>null,
    inReach:(_,a,b,r)=>distance(a,b)<=r,terrainInfo:()=>({defense:0}),moves:()=>[],
    forecast:(_s,_u,_target,w)=>({kill:0,loss:0,dealt:w.damage,taken:0}),
    exchangeOdds:(_u,_target,quote)=>quote,...override
  }
}
test('the firing window resolves a shared destination and evaluates each weapon from the proposed cell',()=>{
  const a=soldier(1,2,{mp:3}),b=soldier(2,3,{mp:2}),lord=enemy(7,5)
  const c={s:{units:[a,b,lord]},line:[a,b],range:new Map([
    [a,stats(1,[{reach:1,damage:3},{reach:1,damage:9}])],[b,stats()]
  ])}
  const P=combat({
    moves:(v,id,safe)=>{
      assert.equal(v,c.s);eq(safe,true)
      return id===1?[cell(4),cell(4,1)]:[cell(4)]
    },
    forecast:(s,u,g,w)=>{
      eq([s===c.s,u.x,g===lord],[true,4,true])
      return {dealt:w.damage-u.y,loss:.25,taken:2,kill:0}
    }
  })
  const q=windowOf(P,c.s,c,lord)
  eq(q.hits.map(t=>[t.u.id,t.key,t.attack]),[[2,'4,0',0],[1,'4,1',1]])
  eq([q.head.u.id,q.dealt,q.risk,q.taken,q.hp],[2,17,.5,4,10])
  eq([a.x,b.x],[2,3])
})
test('firing ignores unavailable troops, blocked sight, guards, fatal defenses and illegal weapons',()=>{
  const bow=soldier(1,3),mover=soldier(2,0,{mp:4}),far=soldier(3,-1,{mp:1}),lord=enemy(9,5)
  const weapons=[{reach:1,damage:100},{reach:2,damage:80},{reach:2,damage:5}]
  const c={s:{},line:[...invalid(),far,bow,mover],range:new Map([[bow,stats(2,weapons)],[far,stats()],[mover,stats()]])}
  const P=combat({
    moves:(_v,id)=>{
      eq(id,mover.id)
      return [{...cell(4),z:1},cell(1),cell(4),cell(4,1),cell(5,-1)]
    },
    inReach:(_s,p)=>p.y!==-1,
    wildAt:(_s,p)=>p.y===1,
    defensePreview:(_s,u,p)=>({failed:u===mover&&p.y===0}),
    preview:(_s,id,t,k)=>id===bow.id&&t===lord.id&&k===2
  })
  const q=windowOf(P,c.s,c,lord)
  eq(q.hits.map(t=>[t.u.id,t.attack,t.dealt]),[[1,2,5]])
  assert.equal(q.head.p,bow)
  eq(windowOf({...P,preview:()=>false},c.s,c,lord).hits,[])
})
test('release threshold prices total casualty risk and accepts a high-probability lethal first shot',()=>{
  const plan={head:{kill:.799},dealt:13.75,hp:10,risk:.5}
  eq(ready(null),false)
  eq(ready({...plan,head:null}),false)
  eq(ready(plan,1.25),true)
  eq(ready({...plan,dealt:13.74},1.25),false)
  eq(ready({...plan,risk:.51},1.25),false)
  eq(ready({...plan,dealt:0,head:{kill:.8}},1.25),true)
})

test('screen the keep with nearby defenders, retain four marchers and respect the column limit',()=>{
  const chief=soldier(90,0,{type:'leader'}),goal=enemy(99,15)
  const army=[1,2,4,5,6,7].map(x=>soldier(x,x))
  const c={line:[...invalid(),...army],chief,range:new Map(army.map(u=>[u,stats()]))}
  const P={distance,formation:u=>u.id===1||u.id===4?'armor':'bow'}
  const ids=(q,list=c.line)=>force(P,{...c,line:list},goal,q).map(t=>t.id)
  eq(ids(variants.convoy),[7,6,5,4])
  eq(ids(variants.stride),[7,6,5,4,2])
  eq(ids(variants.convoy,army.slice(0,4)),[5,4,2,1])
  eq(ids({...variants.convoy,limit:2}),[7,6])
  eq(waves(P,c,goal,2),0)
  eq(waves(P,c,goal,3),3)
})
test('maintain a distant focus until a home threat or a lost objective requires a change',()=>{
  const chief=soldier(90,0),u=soldier(1,3),P={distance}
  const group=(side,x)=>({side,lord:enemy(90+side,x,side),goal:{x,y:0}})
  const a=group(1,13),b=group(2,19),alarm=group(3,8)
  const c={chief,line:[u],range:new Map([[u,stats()]]),ranked:[b,a]}
  const pick=(focus=0,gone=[],q=variants.convoy)=>target(P,c,focus,new Set(gone),q)
  eq(pick(),a)
  eq(pick(0,[],variants.flank),b)
  eq(pick(2),b)
  c.ranked.push(alarm)
  eq(pick(2),alarm)
  eq(pick(2,[3]),b)
  b.goal=null
  eq(pick(2,[3]),a)
  eq(pick(1,[1,3]),undefined)
})

const act=(op,type,data)=>({kind:'economy',op,type,...data})
function town({round=2,wood=3,cash=12,actions=1,output=0}={}){
  const chief=soldier(99,0,{type:'leader'}),goal={x:12,y:0}
  const s={round,units:[chief],config:{townLimits:{actions}},bag:{},gold:[cash],used:0,
    stock:{wood,gem:2,crystal:3},commands:[{used:true,points:0}]}
  const c={s,chief,line:[],range:new Map(),ranked:[{side:1,goal}]}
  const P=combat({
    routes:()=>new Map(),explored:()=>true,v4Visible:v=>v,v7Context:()=>c,formation:()=> 'bow',
    townBlocked:(s,k)=>s.used>=s.config.townLimits.actions||k==='trade'&&!!s.tradeBlocked,
    townCounts:s=>({actions:s.used}),ecoStock:s=>s.stock,capitalLevel:()=>2,
    economy:{has:()=>true,recipes:{tailwind:{cost:{wood:4,gem:2,crystal:3}}},
      production:()=>({wood:output}),prices:()=>({buy:4}),quote:(s,a)=>a.amount*4<=s.gold[0]},
    v11Orders:{act,build:()=>undefined,craft:(s,type)=>s.stock.wood>=4?act('craft',type):undefined,
      funds:s=>s.gold[0],item:(u,item)=>({kind:'use',id:u.id,item}),
      move:(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})},
    usable:(s,u,item)=>!!s.bag[item]
  })
  return {s,c,P}
}
function drive(P,make=surge,q=plans.bank){
  const events=[]
  const normal=()=>()=>({next:()=>({kind:'end'})})
  const turn=make(normal,q)(P,{notify:e=>events.push(e)},()=>assert.fail('unexpected fallback'),()=>{})
  return {events,turn}
}
test('supply respects the trade block, price quote, cash reserve, expected production and stock target',()=>{
  const {P,s}=town()
  eq(supply(P,s,0),undefined)
  s.tradeBlocked=true
  eq(supply(P,s,2),undefined)
  s.tradeBlocked=false
  s.gold[0]=11
  eq(supply(P,s,2),undefined)
  s.gold[0]=12
  eq(supply(P,s,2),act('buy','wood',{amount:1}))
  P.economy.quote=()=>false
  eq(supply(P,s,2),undefined)
  const next=town({output:1})
  eq(supply(next.P,next.s,2),undefined)
  s.stock.wood=4
  s.bag.tailwind=2
  eq(supply(P,s,2),undefined)
  eq(supply(P,s,3),act('craft','tailwind'))
})
test('a single available action buys materials now, then crafts next turn under a fresh quota',()=>{
  const {P,s}=town({round:1})
  const {turn,events}=drive(P)
  eq(turn(s).next(),{kind:'end'})
  s.round=2
  const buy=turn(s)
  eq(buy.next(),act('buy','wood',{amount:1}))
  s.used++;s.stock.wood++;s.gold[0]-=4
  eq(buy.next(s),{kind:'end'})
  s.round++;s.used=0
  const craft=turn(s)
  eq(craft.next(),act('craft','tailwind'))
  s.used++;s.bag.tailwind=1;s.stock.wood=0
  eq(craft.next(s),{kind:'end'})
  eq(events.map(e=>[e.round,e.why,e.funds,e.actions]),[[2,'supply',12,0],[3,'supply',8,0]])
})
test('both planners defer the opening, unrestricted towns and later turns to the incumbent',()=>{
  for(const [make,q] of [[player,variants.convoy],[surge,plans.bank]]){
    const {P,s}=town({wood:4})
    const {turn,events}=drive(P,make,q)
    for(const [round,actions] of [[1,1],[2,undefined],[2,0],[50,2]]){
      s.round=round;s.config.townLimits.actions=actions
      eq(turn(s).next(),{kind:'end'})
    }
    eq(events,[])
    s.round=2
    eq(turn(s).next(),act('craft','tailwind'))
  }
})
test('town preparations stop at four orders even under a larger published limit',()=>{
  for(const [make,q] of [[player,variants.convoy],[surge,plans.bank]]){
    const {P,s}=town({actions:10})
    P.economy.has=()=>false
    P.v11Orders.build=(_s,type)=>act('build',type)
    const {turn,events}=drive(P,make,q)
    const t=turn(s)
    for(;s.used<4;s.used++)eq(t.next(),act('build','sanctum'))
    eq(t.next(),{kind:'end'})
    eq(events.map(e=>e.actions),[0,1,2,3])
  }
})
test('wind is gated by the available column, launch round and a limited expenditure window',()=>{
  function column(n,make,q){
    const {P,c,s}=town()
    c.line=Array.from({length:n},(_,i)=>soldier(i+1,4,{y:i}))
    s.units.push(...c.line)
    c.range=new Map(c.line.map(u=>[u,stats()]))
    s.bag.tailwind=3
    const {turn}=drive(P,make,q)
    return round=>{s.round=round;return turn(s).next().kind}
  }
  eq(column(1,player,variants.stride)(3),'use')
  eq(column(2,player,variants.convoy)(3),'end')
  eq(column(3,player,variants.convoy)(3),'use')
  eq(column(1)(9),'end')
  const delayed=column(2)
  eq([6,8,9,10,12].map(delayed),['end','end','use','use','end'])
})
function contact(){
  const {P,c,s}=town()
  const u=soldier(1,2,{mp:2}),b=soldier(2,2,{y:4})
  const first=enemy(7,5),next=enemy(8,3,2,4)
  c.line=[u,b]
  c.range=new Map(c.line.map(u=>[u,stats()]))
  c.ranked=[first,next].map(lord=>({side:lord.side,goal:lord,lord}))
  s.units.push(u,b,first,next)
  P.moves=()=>[cell(4)]
  P.forecast=()=>({kill:.9,loss:0,dealt:9,taken:0})
  const {turn,events}=drive(P,surge,plans.volley)
  const t=turn(s)
  eq(t.next(),{kind:'move',id:1,x:4,y:0,z:0})
  u.x=4;u.mp=0
  return {P,s,u,events,t}
}
test('a proposed shot is rechecked on arrival and abandoned when the weapon is no longer legal',()=>{
  const {P,t,events}=contact()
  P.preview=()=>false
  eq(t.next(),{kind:'end'})
  eq(events.map(e=>e.why),['aim'])
})
test('the next volley releases the previous focus when a confirmed defeat removes its commander',()=>{
  const {s,u,t,events}=contact()
  eq(t.next(),{kind:'attack',id:1,target:7,attack:0})
  u.acted=true
  s.units=s.units.filter(t=>t.id!==7)
  eq(t.next(),{kind:'attack',id:2,target:8,attack:0})
  eq(events.map(e=>[e.why,e.focus,e.quote.strikes]),[['aim',1,1],['fire',1,1],['fire',2,1]])
})
