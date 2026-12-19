import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,existsSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {home,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {decide,invest,packageBid} from '../scripts/mistvale-evolution-inlet-jetty-invest.mjs'
const eq=assert.deepEqual
test('quote two reinforcements together, do not spend the same money or metal twice',()=>{
  const shield={type:'armor',wall:1,shot:0,med:0,value:17,hero:'odan',cost:{gold:14,metal:1}}
  const healer={type:'healer',wall:0,shot:0,med:1,value:13,cost:{gold:11,metal:1}}
  const archer={type:'archer',wall:0,shot:1,med:0,value:12,cost:{gold:12}}
  const plan=(budget,metal,slots=2)=>packageBid([shield,healer,archer],{wall:0,shot:2,med:0},4,
    {wood:0,stone:0,metal,gem:0,crystal:0},budget,slots,true)
  eq(plan(28,2).a,shield)
  eq(plan(28,2).b,healer)
  eq(plan(28,1).b,archer)
  eq(plan(14,2).b,null)
  eq(plan(28,2,1).b,null)
  eq(plan(9,2),undefined)
  assert.throws(()=>invest('missing'))
})
test('a standalone script quotes identical offers with hidden units and cash changed',()=>{
  const src=readFileSync(new URL('../scripts/mistvale-evolution-inlet-jetty-invest.mjs',import.meta.url),'utf8')
  const offline=runInNewContext(src.replaceAll('export function','function')+'\ndecide')
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    for(const sides of [2,3,4])for(const k of ['staff','stores']){
      const g=open({sides,races:Array(sides).fill(0),seed:1381,fog:'all'})
      try{
        const sample=(v,f)=>JSON.stringify(mask.wrap(s=>({next:()=>f(M,s,k)}))(v).next(v))
        const v=g.view()
        v.config.seed=0
        const a=JSON.parse(sample(v,decide)).action
        assert.ok(g.act(a))
        const s=g.view()
        s.config.seed=0
        const expected=sample(s,decide)
        eq(sample(s,offline),expected)
        for(const u of s.units)if(u.side&&!M.explored(s,u))u.hp=1
        s.gold[1]=1234
        eq(sample(s,decide),expected)
      }finally{g.dispose()}
    }
  }finally{mask.close();undo()}
})
const folder=join(home,'harbor-pair-gap','384a556630835628143b34b2499b704ed6553f039c105fd881a5e67641d10e89')
test('both investments issue legal orders on historical unconverted SEARCH seats and use normal controllers afterward',
  {skip:!existsSync(join(folder,'rows.json'))},()=>{
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const rows=get(folder,'rows')
  const chosen=rows.filter(t=>!t.won&&t.reason==='empty'&&t.seat===0)
  eq(chosen.length,35)
  let total=0
  try{
    for(const t of chosen){
      const p=get(join(home,'variety','07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc',String(t.i)),'plan')
      eq([p.split,p.map.terrain],['search',t.terrain])
      for(const k of ['staff','stores']){
        const g=open(p.map.config)
        try{
          const v=g.view(),actions=[],entries=[]
          v.config.seed=0
          const driver=invest(k)(M,{notify(){}},()=>({next(){return {kind:'end'}}}),x=>entries.push(x))
          const turn=mask.wrap(driver)(v)
          for(let j=0;j<=6;j++){
            const s=g.view()
            s.config.seed=0
            const a=turn.next(s)
            if(a.kind==='end')break
            assert.ok(g.act(a))
            actions.push(a)
          }
          eq(entries.map(e=>e.action),actions)
          eq(actions[0].type,k==='staff'?'hall':'market')
          total+=actions.length
        }finally{g.dispose()}
      }
    }
  }finally{mask.close();undo()}
  assert.ok(total>200)
})
