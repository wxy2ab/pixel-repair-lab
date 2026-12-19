import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {category} from '../scripts/mistvale-evolution-adaptive-recipe.mjs'
import {sample} from '../scripts/mistvale-evolution-routing-data.mjs'

const traceHash=t=>createHash('sha256').update(t.map(a=>JSON.stringify(a)+'\n').join('')).digest('hex')
const key=p=>JSON.stringify(category(p))
function fixture({axis=false,changed=true}={}){
  const lead={kind:'move',id:17},keep={kind:'economy',op:'upgrade',type:'market',branch:1}
  const alternate={...keep,branch:2},x={sides:2,city:1,foes:0}
  const order=(name,a)=>({name,x,plan:{actions:[a]}})
  const first={kind:'edit-axis',plans:[{name:'keep',x},{name:'concentrate',x:{...x,span:1}}],
    offset:1,round:2,choice:0}
  const kind=axis?'edit-axis':'edit-upgrade'
  const plans=axis?[...first.plans,{name:'redirect',x:{...x,span:3}}]:
    [order('keep',keep),order('building',{...keep,type:'hall'}),order('branch',alternate)]
  const menu={kind,plans,offset:2,round:2,choice:0}
  const trees=changed?{[kind]:{[key(plans[0])]:{[key(plans[2])]:1}}}:{}
  const policy={classifier:{version:1,trees},split:{}}
  function game(action,win){
    const trace=[[0,2,{kind:'move',id:1}],[1,2,lead],[1,2,action]]
    const result={commands:[1,2],losses:[9,win?3:4],winner:win?1:null,reason:win?'leaders':'timeout',rounds:2}
    return {trace,hash:traceHash(trace),combat:103,terrain:'terrain',result}
  }
  const control={...game(keep,true),win:true,menus:[first,menu]}
  const candidate=changed?{...game(axis?{kind:'move',id:7}:alternate,false),at:1,changes:1}:null
  const record={stage:7,i:4,players:2,seat:1,at:changed?1:-1,base:true,baseTimeout:false,
    baseHash:control.hash,candidate:!changed,candidateTimeout:changed,candidateHash:candidate?.hash??control.hash,
    changed,changes:changed?1:0,work:changed?3:0}
  return {record,control,candidate,policy}
}
const read=({record,control,candidate,policy})=>sample(record,control,candidate,policy)

test('recover the first nonzero shared vote with its full menu, retaining a lost baseline win',()=>{
  const f=fixture(),before=structuredClone(f)
  assert.deepEqual(read(f),{
    id:'7-4',group:'7',i:4,players:2,seat:1,
    menu:{kind:'edit-upgrade',plans:f.control.menus[1].plans,choice:2},
    base:{win:true,timeout:false,hash:f.control.hash,rounds:2,losses:3,actions:3},
    shared:{win:false,timeout:true,hash:f.candidate.hash,rounds:2,losses:4,actions:3}
  })
  assert.deepEqual(f,before)
})

test('a delayed axis vote selects orders, not the first downstream movement command',()=>{
  const f=fixture({axis:true})
  const {menu}=read(f)
  assert.equal(menu.kind,'edit-axis')
  assert.equal(menu.choice,2)
  assert.equal(menu.plans[menu.choice].x.span,3)
  assert.equal(menu.plans[menu.choice].plan,undefined)
})

test('unchanged controls remain in the sample without inventing a candidate game',()=>{
  const f=fixture({changed:false})
  const s=read(f)
  assert.equal(s.menu,null)
  assert.deepEqual(s.base,s.shared)
  assert.notEqual(s.base,s.shared)
  assert.equal(s.shared.actions,3)
  f.candidate=fixture().candidate
  assert.throws(()=>read(f),/without a changed ballot/)
})

test('reject divergent prefixes even if both full command hashes have been freshly computed',()=>{
  const f=fixture()
  f.candidate.trace[0][2].id=2
  f.record.candidateHash=f.candidate.hash=traceHash(f.candidate.trace)
  assert.throws(()=>read(f),/command prefix/)
  const g=fixture()
  g.candidate.trace[2][2]={kind:'other'}
  g.record.candidateHash=g.candidate.hash=traceHash(g.candidate.trace)
  assert.throws(()=>read(g),/chosen action/)
})

test('fail closed on changed archives, policy votes, assignment or terminal metadata',()=>{
  for(const alter of [
    f=>f.control.trace[0][2].id++,
    f=>f.candidate.trace[0][2].id++,
    f=>f.candidate.combat++,
    f=>f.candidate.terrain='wrong',
    f=>f.candidate.result.commands[1]++,
    f=>f.record.base=false,
    f=>f.record.candidateTimeout=false,
    f=>f.record.seat=0,
    f=>f.record.stage=8,
    f=>f.record.i=128,
    f=>f.record.at=0,
    f=>f.policy.classifier.trees={},
    f=>f.control.menus[0].choice=1,
    f=>f.candidate=null
  ]){
    const f=structuredClone(fixture())
    alter(f)
    assert.throws(()=>read(f),String(alter))
  }
})
