import {test} from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-free-for-all.mjs'
import {barrage} from '../scripts/mistvale-evolution-cairn-damage.mjs'

const fields=['kill','loss','dealt','taken']
function close(a,b){
  for(const k of fields)assert.ok(Math.abs(a[k]-b[k])<1e-9,k+' '+a[k]+' vs '+b[k])
}

// Independent joint enumeration. Keep both HPs, both miss streaks and the
// stop flag in each node. Do not factor or share forecasts across HPs.
function joint(P,s,index,horns){
  let states=[{a:s.units[0],b:s.units[1],p:1}]
  const out={kill:0,loss:0,dealt:0,taken:0}
  for(let stage=0;stage<=horns;stage++){
    const next=new Map()
    for(const {a,b,p} of states){
      const f=P.forecast(Object.create(s,{units:{value:[a,b]}}),a,b,P.stats(a).attacks[index])
      let q=[{a,b,p}]
      const turns=[]
      for(let n=0;n<Math.max(f.attacker.strikes,f.defender?.strikes??0);n++){
        const reply=n<(f.defender?.strikes??0)
        if(reply&&f.first)turns.push(true)
        if(n<f.attacker.strikes)turns.push(false)
        if(reply&&!f.first)turns.push(true)
      }
      for(const counter of turns){
        const r=[],t=counter?'a':'b',miss=counter?'ma':'mb',w=counter?f.defender:f.attacker
        for(const z of q){
          if(z.done){r.push(z);continue}
          const chance=(z[miss]?M.followup(w.chance):w.chance)/100
          const c=(w.crit??0)/100,u=(w.precision??0)/100
          for(const [d,m] of [[0,1-chance],[w.damage,chance*(1-c-u)],
            [w.critDamage,chance*c],[w.precisionDamage,chance*u]]){
            if(m<=0)continue
            const hurt=Math.min(z[t].hp,d),p=z.p*m
            out[counter?'taken':'dealt']+=hurt*p
            const v={...z[t],hp:z[t].hp-hurt}
            const done=v.hp===0
            if(done&&!M.revive(s,v,[])){
              out[counter?'loss':'kill']+=p
              continue
            }
            r.push({...z,[t]:v,p,[miss]:!hurt,done})
          }
        }
        q=r
      }
      if(stage===horns)continue
      for(const t of q){
        const u={...t.a,acted:true,mp:0}
        // M.itemAction requires the friendly seat.
        assert.ok(M.itemAction({side:0,phase:'playing',bag:{skyhorn:1}},u,{kind:'use',item:'skyhorn'},[]))
        const id=[u.hp,t.b.hp,u.gear,t.b.gear].join('/')
        if(next.has(id))next.get(id).p+=t.p
        else next.set(id,{a:u,b:t.b,p:t.p})
      }
    }
    states=[...next.values()]
  }
  return out
}

function position(){
  const s=M.newGame(0)
  s.units=[{...s.units[2],x:2,y:2,hp:16,gear:'keenlens'},
    {...s.units.find(u=>u.side),type:'leader',x:4,y:3,hp:25}]
  for(const k of ['seed','rng'])Object.defineProperty(s,k,{get(){throw Error('Read a private combat value')}})
  return s
}
const attack=(damage,strikes=1,chance=100)=>({damage,strikes,chance})
function fixed(forecast){
  return {stats:M.stats,exchangeOdds:M.exchangeOdds,forecast}
}

test('no horn agrees with the game for a ranged hit and a counter',()=>{
  const s=position(),[a,b]=s.units
  const f=M.forecast(s,a,b,M.stats(a).attacks[0])
  assert.ok(f.defender)
  close(barrage(M,s,a,b,0,0),M.exchangeOdds(a,b,f))
  const P=fixed(()=>({attacker:attack(12,2,60),defender:attack(16,2,35),first:true}))
  close(barrage(P,s,a,b,0,0),joint(P,s,0,0))
})

test('sequential damage, 12 HP heal and first-strike retaliation',()=>{
  const s=position(),[a,b]=s.units
  a.hp=11;b.hp=20
  const P=fixed((v,x,y)=>{
    assert.equal(v.units[0],x)
    assert.equal(v.units[1],y)
    if(y.hp<20){assert.equal(x.hp,13);assert.equal(x.mp,0);assert.equal(x.acted,false)}
    return {attacker:attack(10),defender:attack(10),first:true}
  })
  close(barrage(P,s,a,b,0),{kill:1,loss:0,dealt:20,taken:20})
  a.hp=10
  close(barrage(P,s,a,b,0,4),{kill:0,loss:1,dealt:0,taken:10})
})

test('a lethal strike spends only one plume and stops the current exchange',()=>{
  const s=position(),[a,b]=s.units
  a.gear=b.gear='phoenix'
  const P=fixed(()=>({attacker:attack(100,3),defender:attack(100,3),first:true}))
  const hp=Math.min(M.stats(a).hp,Math.ceil(M.stats(a).hp/2)+12)
  close(barrage(P,s,a,b,0,0),{kill:0,loss:0,dealt:0,taken:a.hp})
  close(barrage(P,s,a,b,0,1),{kill:0,loss:1,dealt:0,taken:a.hp+hp})
  const Q=fixed(()=>({attacker:attack(100,3),defender:attack(100,3)}))
  close(barrage(Q,s,a,b,0,2),{kill:1,loss:0,dealt:b.hp+Math.ceil(M.stats(b).hp/2),taken:0})
})

test('mixed crit, precision, misses and revivals match full joint enumeration',()=>{
  const s=position(),[a,b]=s.units
  a.gear=b.gear='phoenix'
  const P=fixed((v,x,y)=>({
    attacker:{...attack(y.hp>20?8:11,2,62),crit:23,precision:8,critDamage:16,precisionDamage:22},
    defender:{...attack(9,2,57),crit:19,precision:6,critDamage:14,precisionDamage:18},
    first:x.hp<=16
  }))
  for(const n of [0,1,2])close(barrage(P,s,a,b,0,n),joint(P,s,0,n))
})

test('actual game forecasts preserve HP-dependent modifiers, no mutation or hidden input',()=>{
  const s=position(),[a,b]=s.units
  const standalone=Function('return ('+barrage.toString()+')')()
  for(const gear of ['daystar','keenlens']){
    a.gear=gear
    b.hp=M.stats(b).hp
    const before=structuredClone(s.units)
    close(standalone(M,s,a,b,0),joint(M,s,0,1))
    assert.deepEqual(s.units,before)
  }
  assert.throws(()=>barrage(M,s,a,b,0,-1),RangeError)
  assert.throws(()=>barrage(M,s,a,b,99),RangeError)
})
