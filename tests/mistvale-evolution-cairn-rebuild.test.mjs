import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {test} from 'node:test'
import {rebuild,repairs} from '../scripts/mistvale-evolution-cairn-rebuild.mjs'

async function smoke(verify){
  const {native,game,control,check}=await import('../scripts/mistvale-evolution-toll-eval-control.mjs')
  const {home,get,parent,verified}=await import('../scripts/mistvale-evolution-cairn-arena.mjs')
  const {blend}=await import('../scripts/mistvale-evolution-cairn-blend.mjs')
  const {digest}=await import('../scripts/mistvale-v13-auto-jobs.mjs')
  const {version,packed,compress}=await import('../scripts/mistvale-evolution-jobs.mjs')
  const {write}=await import('../scripts/mistvale-evolution-reactive-fit.mjs')
  const {installKnownForts}=await import('../scripts/mistvale-evolution-known-forts.mjs')
  const source='e38dac3199ef6a86bbdaed5a64cff46516d27f5fdf7af608a6043e34f8bc2b23'
  const dir=join(home,'series',source),plan=get(dir,'plan'),model=get(dir,'model'),weights=parent()
  assert.deepEqual([digest(plan),plan.split,digest(model),digest(weights)],[source,'search',plan.model,plan.weights])
  const map=plan.maps.find(t=>t.i===2479),seat=1
  const controlRow=verified(dir,source,map,seat,'hold')
  assert.equal(controlRow.one.data.result.reason,'timeout')
  const revision=version(['mistvale-evolution-cairn-rebuild.mjs','mistvale-evolution-cairn-blend.mjs'])
  const spec={revision,source,link:controlRow.link,map:map.i,seat,repairs}
  const key=digest(spec),target=join(home,'../cairn-rebuild',key),M=native()
  const finish=installKnownForts(M)
  try{
    write(target,'plan',spec,verify)
    const summary=[]
    for(const [name,q] of Object.entries(repairs)){
      const file=join(target,name+'.json.gz')
      const request=digest([key,name])
      const one=game(M,weights,map,seat,(M,ctx,spec,record)=>{
        const prior=blend(M,ctx,spec,record,control(M,ctx,spec),model,plan.options.hold)
        return rebuild(M,ctx,prior,record,q)
      })
      const receipt=check(M,map,one,seat)
      const link=digest([request,one,receipt])
      assert.equal(receipt.repairs,0)
      const log=one.observations.filter(t=>t.value.stage==='rebuild')
      const first=log[0]?.offset??one.data.trace.length
      assert.deepEqual(one.data.trace.slice(0,first),controlRow.one.data.trace.slice(0,first))
      if(!verify&&!existsSync(file))compress(file,{request,one,receipt,link})
      assert.equal(digest(packed(file)),digest({request,one,receipt,link}))
      const {rounds,winner,reason,survivors}=one.data.result
      const counts=Object.fromEntries([...Map.groupBy(log,t=>t.value.why)].map(([k,g])=>[k,g.length]))
      const row={name,link,first,round:log[0]?.value.round,counts,rounds,winner,reason,survivors}
      console.log(JSON.stringify(row));summary.push(row)
    }
    write(target,'summary',{key,summary},verify)
    console.log(key)
  }finally{finish()}
}
if(process.argv.includes('--smoke'))await smoke(process.argv.includes('--verify'))

// Small deterministic command menus. The smoke test above is the only
// test that loads an archived trajectory or runs the native game engine.
function fixture(){
  const point=x=>({x,y:0,z:0})
  const troop=(id,x,props={})=>({id,side:0,type:'bow',mp:4,hp:50,...point(x),...props})
  const lord=troop(1,4,{type:'leader'})
  const s={side:0,phase:'playing',round:16,config:{victory:'leaders'},units:[lord],gold:[180,0],fog:true}
  for(const k of ['rng','seed','combat'])Object.defineProperty(s,k,{get(){throw Error('Private field')}})
  const raw='kc..........'
  let frontier=10
  const row=new Proxy(raw.split(''),{get(arr,k){
    if(+k>frontier)throw Error('Unknown terrain')
    return arr[k]
  }})
  const M={
    v4Visible:v=>v,townLimits:()=>({actions:0}),mapOf:()=>({w:raw.length,h:1,tiles:[row]}),
    ecoStock:()=>({wood:0,metal:0}),distance:(a,b)=>Math.abs(a.x-b.x),
    explored:(_,p)=>p.x<=frontier,neighbors:x=>[point(x-1),point(x+1)],
    stats:u=>({mp:4,hp:40,reach:u.type==='wall'?1:3,cost:15,heal:0,attacks:[{damage:10,strikes:2}]}),
    formation:u=>u.type==='wall'?'armor':'ranged',twilightUnit:(_,u)=>u,
    routes:()=>new Map(Array.from({length:raw.length},(_,x)=>[x,{cost:x}])),villageKey:p=>p.x,
    moves:(v,id)=>{
      const u=v.units.find(t=>t.id===id)
      return Array.from({length:11},(_,x)=>({...point(x),cost:Math.abs(x-u.x),path:[point(x)]}))
        .filter(t=>t.cost>0&&t.cost<=u.mp)
    },
    recruitCells:v=>v.units[0].x===0?[point(1)]:[],recruitTypes:()=>['wall','bow'],
    evasion:()=>0,
    v11Orders:{
      funds:v=>v.gold[0],move:(u,t)=>({kind:'move',id:u.id,...point(t.x)}),
      pay:(v,a,c,keep)=>v.gold[0]>=keep+c.gold?a:undefined
    }
  }
  const context=[],record=[]
  let pulls=0
  function start(mode,orders=[]){
    const base=()=>({next:()=>{pulls++;return orders.shift()??{kind:'end'}}})
    return rebuild(M,{notify:e=>context.push(e)},base,e=>record.push(e),repairs[mode])
  }
  return {s,lord,M,troop,start,context,record,pulls:()=>pulls,limit:x=>{frontier=x}}
}
test('a proposed base order is never intercepted, repeated end is consumed only once',()=>{
  const h=fixture(),prior={kind:'order',id:1,order:'ward'}
  const turn=h.start('return',[prior])(h.s)
  assert.equal(turn.next(),prior)
  assert.equal(h.context.length,0)
  assert.deepEqual(turn.next(),{kind:'move',id:1,x:0,y:0,z:0})
  h.lord.x=0
  const a=turn.next()
  assert.equal(a.kind,'recruit')
  assert.equal(a.type,'wall')
  assert.equal(turn.next().kind,'end')
  assert.equal(turn.next().kind,'end')
  assert.equal(h.pulls(),2)
  assert.deepEqual(h.context,h.record)
  assert.deepEqual(h.record.map(e=>e.why),['home','hire'])
})
test('skip the opening, town-limited and non-leader games',()=>{
  for(const kind of ['opening','town','objective']){
    const h=fixture()
    if(kind==='opening')h.s.round=5
    if(kind==='town')h.M.townLimits=()=>({actions:1})
    if(kind==='objective')h.s.config.victory='eliminate'
    assert.equal(h.start('split')(h.s).next().kind,'end')
    assert.equal(h.record.length,0)
  }
})
test('no move onto a threatened keep or an unexplored path',()=>{
  const h=fixture()
  h.s.units.push(h.troop(2,2,{side:1}))
  assert.equal(h.start('return')(h.s).next().kind,'end')
  h.s.units.pop()
  h.M.moves=()=>[{x:0,y:0,z:0,cost:4,path:[{x:11,y:0,z:0}]}]
  assert.equal(h.start('return')(h.s).next().kind,'end')
  assert.equal(h.record.length,0)
})
test('do not disengage while the opposing leader is still seen',()=>{
  const h=fixture()
  h.s.units.push(h.troop(9,10,{side:1,type:'leader'}))
  assert.equal(h.start('return')(h.s).next().kind,'end')
})
test('scout mode sends a mobile ally to a surveyed frontier without reading hidden tiles',()=>{
  const h=fixture()
  h.limit(8)
  h.s.units.push(h.troop(2,5))
  const turn=h.start('scout')(h.s),a=turn.next()
  assert.equal(a.id,2)
  assert.equal(a.x,8)
  assert.equal(h.record[0].why,'scout')
})
test('a dry and recently fighting unit does not trigger the extension',()=>{
  const h=fixture()
  h.s.gold[0]=16
  const driver=h.start('return',[{kind:'attack',id:6,target:9}])(h.s)
  assert.equal(driver.next().kind,'attack')
  assert.equal(driver.next().kind,'end')
  assert.equal(h.record.length,0)
})
test('split scouts take separated destinations, with at most one move per actor',()=>{
  const h=fixture()
  h.lord.x=0
  h.s.gold[0]=0
  const front=h.troop(2,8),rear=h.troop(3,2)
  h.s.units.push(front,rear)
  const turn=h.start('split')(h.s)
  const a=turn.next()
  assert.equal(a.id,2)
  front.x=a.x
  const b=turn.next()
  assert.equal(b.id,3)
  assert.ok(Math.abs(a.x-b.x)>=5)
  assert.equal(turn.next().kind,'end')
  assert.deepEqual(h.record.map(t=>t.why),['scout','scout'])
})
