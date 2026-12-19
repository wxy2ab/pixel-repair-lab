import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {dir,load} from '../scripts/mistvale-evolution-role-study.mjs'
import {evaluateMatrix,moveVector,roleMoves} from '../scripts/mistvale-evolution-role-moves.mjs'

const strike=(dealt,taken=0,legal=true)=>({dealt,taken,legal,potential:true,net:dealt-taken})
const idle={legal:false,potential:false}
const make=(a,b,forward,reverse=idle)=>({a,b,forward,reverse})
test('two rays from one unit are alternatives and focus cannot overkill the same target',()=>{
  const b={own:[{id:4,hp:20},{id:5,hp:8}],foes:[{id:6,hp:10},{id:7,hp:14}],
    pairs:[make(4,6,strike(9),strike(5)),make(4,7,strike(8)),
      make(5,6,strike(8),strike(9)),make(5,7,strike(5,2))]}
  const {features,score,allocation}=evaluateMatrix(b)
  assert.equal(features.ready,4)
  assert.equal(features.offense,12)
  assert.equal(features.danger,8)
  assert.equal(features.exposed,2)
  assert.equal(score,4)
  assert.deepEqual(allocation.forward.map(t=>t.target),[6,7])
  b.pairs.pop()
  assert.equal(evaluateMatrix(b).features.offense,10)
  b.pairs[2].forward.legal=false
  assert.equal(evaluateMatrix(b).features.offense,9)
})

test('equal net does not merge mutual danger with no available action',()=>{
  const s={own:[{id:1,hp:20}],foes:[{id:2,hp:20}]}
  const a=evaluateMatrix({...s,pairs:[make(1,2,idle)]})
  const b=evaluateMatrix({...s,pairs:[make(1,2,strike(14,4),strike(10))]})
  assert.equal(a.score,b.score)
  assert.notDeepEqual(a.features,b.features)
  assert.deepEqual([a.features.danger,b.features.danger],[0,10])
})

test('movement preserves the original board and visibility, including intermediate path cells',()=>{
  const u={id:1,type:'archer',hp:10,x:0,y:0,mp:4,side:0}
  const turn={side:0,phase:'playing',units:[u],fog:true}
  const before=structuredClone(turn)
  const p=(x,via=x)=>({x,y:0,path:[{x:via,y:0}],cost:2})
  const M={v4Visible:s=>s,mapOf:()=>({tiles:['.....']}),moves:()=>[p(1),p(2),p(3,2),p(4)],
    explored:(s,v)=>v.x!==2,groundPower:()=>0}
  const board=(M,s)=>({own:s.units,foes:[],pairs:[]})
  const a={kind:'move',id:1,x:4,y:0}
  const rows=roleMoves(M,turn,a,board)
  assert.deepEqual(rows.map(r=>r.action.x),[4,1])
  assert.deepEqual(turn,before)
  assert.deepEqual(roleMoves(M,turn,{...a,x:2},board),[])
  assert.deepEqual(rows.map(t=>t.features.mobility),[2,2])
  const portable=runInNewContext('('+moveVector.toString()+')')
  for(const t of rows){
    assert.deepEqual([...portable(t)],moveVector(t))
    assert.equal(moveVector(t).length,21)
  }
})

const skip=!existsSync(join(dir,'summary.json'))&&'Optional training snapshot'
test('every compact move expands to its exact signed totals, without trial labels as features',{skip},()=>{
  const {cases}=load()
  assert.deepEqual(cases.map(c=>c.total),[131,107,129])
  let checked=0
  for(const scene of cases){
    const base=scene.moves[scene.original]
    assert.equal(scene.moves.length+scene.more.length,scene.total)
    for(const t of [...scene.moves,...scene.more]){
      let matrix=t.matrix
      if(!matrix){
        matrix={...base.matrix}
        for(const k of ['own','foes','pairs']){
          matrix[k]=matrix[k].slice()
          for(const [j,v] of t.diff[k])matrix[k][j]=v
        }
      }
      assert.equal(matrix.pairs.length,matrix.own.length*matrix.foes.length)
      assert.equal(evaluateMatrix(matrix).score,t.score)
      assert.equal(t.delta,t.score-base.score)
      const clean={...t,get outcome(){throw Error('read continuation outcome')}}
      assert.deepEqual(moveVector(clean),moveVector(t))
      checked++
    }
  }
  assert.equal(checked,367)
  const [forest,plain]=cases[0].moves.map(t=>t.matrix.pairs.find(p=>p.a===35&&p.b===24))
  assert.ok(forest.forward.net>18&&plain.forward.net< -9)
  assert.ok(forest.net>18&&plain.net< -11)
  const [old,covered]=cases[1].moves
  assert.equal(old.score,covered.score)
  assert.ok(covered.matrix.pairs.find(t=>t.a===34&&t.b===18).forward.counter.screens.includes(32))
  assert.equal(old.allocation.reverse.find(t=>t.actor===18).target,41)
  assert.equal(covered.allocation.reverse.find(t=>t.actor===18).target,41)
})
