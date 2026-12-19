import test from 'node:test'
import assert from 'node:assert/strict'
import {adapter,withHeritage} from '../scripts/mistvale-rl-heritage.mjs'
import {runtime} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'
import {domain} from '../scripts/mistvale-evolution-inlet-flow.mjs'
import {launch} from '../scripts/mistvale-evolution-inlet-shoal-web-policy.mjs'
import {source,control,has} from '../scripts/mistvale-evolution-inlet-lance-control.mjs'
import {replay} from '../scripts/mistvale-evolution-inlet-selfplay-replay.mjs'

const eq=assert.deepEqual
const traditions=['dawnBastion','duskCrypt','groveOak','forgeVault','tideReef','skySpire']
const api=M=>[M.mapOf,M.townCombat,M.townTactics]
function setup(race){
  const heritage=[null,{type:traditions[race],level:2}]
  Object.defineProperty(heritage,2,{get(){assert.fail('Unexplored heritage read')}})
  const v={seat:3,fog:true,eco:{heritage:Object.freeze(heritage)}}
  const layout=Object.freeze({spawns:[0,1,2].map(side=>({side,type:'leader'})),
    armies:Object.freeze([['archer']])})
  const M={
    explored:(_s,p)=>p.side===1,
    mapOf:()=>layout,
    rosterFor:i=>['shared',i+'-unique'],
    clanOf:({type})=>type==='shared'?1:parseInt(type,10),
    heritagePlan(s,side){
      const type=M.mapOf(s).armies[side]?.[0]
      return {type:traditions[type?M.clanOf({type}):1]}
    },
    townCombat:(s,u)=>M.heritagePlan(s,u.side).type,
    townTactics:({s,target},add)=>add(M.heritagePlan(s,target.side).type)
  }
  return {M,v,layout}
}

test('visible heritage projects all six factions only for the combat table',()=>{
  for(const [race,type] of traditions.entries()){
    const {M,v,layout}=setup(race),before=api(M)
    withHeritage(M,v,()=>{
      assert.equal(M.mapOf(v),layout)
      eq(M.mapOf(v).armies,[['archer']])
      eq(M.townCombat(v,{side:1}),type)
      eq(M.townCombat({...v,seat:2},{side:1}),'duskCrypt')
      const ctx={s:Object.create(v),unit:{side:0},target:{side:1}}
      eq(M.townTactics(ctx,x=>x),type)
    })
    eq(api(M),before)
    eq(M.townCombat(v,{side:1}),'duskCrypt')
    eq(withHeritage(M,{...v,fog:false},()=>api(M)),before)
  }
})

test('throwing and asynchronous controllers cannot leave a projected map installed',()=>{
  const {M,v,layout}=setup(0),before=api(M)
  assert.throws(()=>withHeritage(M,v,()=>{
    M.townTactics({s:v,unit:{side:0},target:{side:1}},()=>{throw Error('interrupted')})
  }),/interrupted/)
  eq(api(M),before)
  assert.equal(M.mapOf(v),layout)
  assert.throws(()=>withHeritage(M,v,()=>Promise.resolve()),/synchronous/)
  eq(api(M),before)
})

test('the seat adapter refreshes public evidence from each decision',()=>{
  const {M,v}=setup(5),calls=[]
  const parent=engine=>initial=>{
    calls.push(engine.townCombat(initial,{side:1}))
    return {index:4,next:s=>engine.townCombat(s,{side:1})}
  }
  const driver=adapter(parent)(M)(v)
  eq([driver.index,driver.next(),driver.next({...v,eco:{heritage:[null,{type:'groveOak'}]}})],
    [4,'skySpire','groveOak'])
  eq(calls,['skySpire'])
  eq(driver.next({...v,eco:{heritage:[null,null]}}),'duskCrypt')
})

// Pins are prior public SEARCH traces. No strength benchmark, model fitting
// or access to hidden labels is needed to reproduce the preview regression.
const fixtures=[
  [14,'1d1a5a1cd1fcc1273b5d1cb4ef826a9de524ca009b05a224b1bf96358b9a7bda',580,85,7],
  [17,'3e66e4d50336883f6d3e75d2b8cf2723180064e8e0d9e3a1a32b2968320f8180',576,301,27]
]
for(const [j,hash,n,explored,changes] of fixtures){
  test('masked SEARCH '+j+' preserves unknowns and corrects visible exchanges',
    {skip:!has(j)&&'Local SEARCH control unavailable'},()=>{
      const src=source(j),{m}=src,{data}=control(src)
      eq(data.hash,hash)
      const rt=runtime(),{M,mask,weights}=rt
      const base=v=>M.v1312Turn(v,{...M.v1312Model,memory:{}})
      const parent=(...args)=>launch(...args,weights,domain(m.config))
      const routes=[],start=adapter(parent)(M,{fallback:base,notify:()=>{}},base,t=>routes.push(t))
      let count=0,known=0,changed=0,observed=0
      try{
        replay(M,mask,m,data,(k,r,a,first)=>a.kind==='attack'||(j===14&&k===1&&r===1&&first),
          (v,a,i,k,r)=>{
            if(j===14&&k===1&&r===1&&!routes.length){
              eq(start(v).next(v),a)
              eq(routes[0].stage,'routing')
            }
            if(a.kind!=='attack'||a.target<=0||a.id<=0)return
            const s=M.v4Visible(v),u=s.units.find(t=>t.id===a.id),t=s.units.find(t=>t.id===a.target)
            if(!u||!t||u.gear==='phoenix'||t.gear==='phoenix')return
            const spawn=M.mapOf(s).spawns.find(p=>p.type==='leader'&&p.side===t.side)
            const seen=M.explored(s,spawn)
            const preview=()=>M.preview(s,a.id,a.target,a.attack)
            const raw=preview()
            if(!raw)return
            const prior=M.exchangeOdds(u,t,raw),before=api(M)
            const now=withHeritage(M,v,()=>{
              const duel=preview()
              const projected=M.forecast(s,u,t,M.stats(u).attacks[a.attack??0])
              eq(M.exchangeOdds(u,t,projected),M.exchangeOdds(u,t,duel))
              return M.exchangeOdds(u,t,duel)
            })
            eq(api(M),before)
            eq(M.exchangeOdds(u,t,preview()),prior)
            count++
            if(seen)known++
            else eq(now,prior)
            if(['dealt','taken','kill','loss'].some(key=>Math.abs(prior[key]-now[key])>1e-10))changed++
            if(j===14&&i===1195){
              eq([s.eco.heritage[t.side].type,prior.taken,now.taken],
                ['skySpire',7.117151999999998,6.100416])
              // Inspect one real Shoal suggestion without applying it. Its
              // native combat calls must observe the visible tradition.
              const original=M.townTactics
              try{
                M.townTactics=function(ctx,add){
                  if(ctx.unit.side===t.side||ctx.target.side===t.side){
                    eq(M.heritagePlan(ctx.s,t.side).type,'skySpire')
                    observed++
                  }
                  return original.call(this,ctx,add)
                }
                assert.ok(start(v).next(v)?.kind)
              }finally{M.townTactics=original}
              eq(api(M),before)
            }
            if(j===14&&i===1874){
              eq(withHeritage(M,v,()=>M.townCombat(s,t)),{physicalDefense:10,physicalDamage:3})
              eq(M.townCombat(s,t),{physicalDefense:10,physicalDamage:6,magicDamage:6})
            }
          })
        eq([count,known,changed],[n,explored,changes])
        if(j===14)assert.ok(observed>0)
      }finally{rt.close()}
    })
}
