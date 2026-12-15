import test from 'node:test'
import assert from 'node:assert/strict'
import {gains,inventory,optimize,options} from '../scripts/optimize-mistvale-v136.mjs'

const parse=args=>options(args.split(' '))
const empty={completed:0,archives:new Set()}
function fixture(scores,{saved=0,archived=[],fail}={}){
  const calls=[]
  let completed=saved
  const io={
    log(){},
    inventory:()=>({completed,archives:new Set(archived)}),
    run(pass,tries){
      calls.push(['run',pass,tries])
      assert.equal(pass,completed+1)
      completed++
    },
    load(pass,existing){
      calls.push(['load',pass,existing])
      if(pass===fail)throw Error('Fingerprint mismatch')
      assert.ok(pass<=completed)
      return scores[pass-1].map((score,i)=>({score,baseline:0,initialHash:i+'/0',hash:i+'/'+score}))
    },
    archive(pass,existing){calls.push(['archive',pass,existing])}
  }
  return {io,calls}
}

test('The CLI requires an explicit mode, checks budgets, and rejects evaluation sets',()=>{
  assert.deepEqual(parse('camp --write'),{
    set:'camp',passes:2,workers:4,tries:6,patience:2,archive:false,write:true
  })
  assert.deepEqual(parse('dev --passes 8 --tries 5 --workers 3 --archive --patience 0 --verify'),{
    set:'dev',passes:8,workers:3,tries:5,patience:0,archive:true,write:false
  })
  for(const args of ['camp','camp --write --verify','camp --write --write','camp --write --workers 17',
    'camp --verify --tries 9','camp --passes 0 --write','camp --write --workers','camp --patience -1 --write',
    'fresh --write','transfer --write','replay --write','camp --write --force','camp --passes 1.5 --write'])
    assert.throws(()=>parse(args),args)
})

test('Incomplete checkpoints, gaps and orphan archives never become writable slots',()=>{
  const first=['camp-1.json','camp-1.jsonl'],packed=['camp-1.json','camp-1.jsonl.gz']
  assert.deepEqual(inventory('camp',['league-1.jsonl'],[]),empty)
  assert.deepEqual(inventory('camp',first,packed),{completed:1,archives:new Set([1])})
  for(const [a,b] of [
    [first.slice(1),[]],[first.slice(0,1),[]],[first,packed.slice(1)],[[],packed],
    [[...first,'camp-3.json','camp-3.jsonl'],[]]
  ])assert.throws(()=>inventory('camp',a,b))
})

test('Only new passes are written and improvements to an already improved seat reset patience',()=>{
  const {io,calls}=fixture([[.4,0],[.4,0],[.5,0],[.5,0],[.5,0],[.8,0]],{saved:2})
  const r=optimize(parse('camp --passes 6 --tries 4 --patience 2 --archive --write'),io)
  assert.deepEqual(r.progress.map(p=>p.improved),[1,0,1,0,0])
  assert.equal(r.last,5)
  assert.equal(r.stopped,true)
  assert.deepEqual(calls.filter(([op])=>op==='run'),[['run',3,4],['run',4,4],['run',5,4]])
  assert.deepEqual(calls.slice(0,2),[['load',1,true],['load',2,true]])
  assert.deepEqual(calls.at(-1),['archive',5,false])
})

test('Resuming retains the no-gain streak and existing archives use verification only',()=>{
  const {io,calls}=fixture([[.3],[.3],[.3]],{saved:3,archived:[3]})
  const r=optimize(parse('camp --passes 8 --archive --write'),io)
  assert.equal(r.last,3)
  assert.deepEqual(calls,[['load',1,true],['load',2,true],['load',3,true],['archive',3,true]])
  const more=fixture([[0],[0],[0]],{saved:1})
  assert.equal(optimize(parse('league --passes 3 --patience 0 --write'),more.io).last,3)
})

test('Read-only checks, invalid fingerprints, conflicting writers and score regressions fail closed',()=>{
  const a=fixture([[.1]],{saved:1})
  assert.throws(()=>optimize(parse('camp --verify'),a.io),/Missing search/)
  assert.throws(()=>optimize(parse('camp --passes 1 --archive --verify'),a.io),/Missing replay/)
  assert.ok(a.calls.every(([op])=>op==='load'))
  const b=fixture([[.3]],{saved:1,fail:1})
  assert.throws(()=>optimize(parse('camp --write'),b.io),/Fingerprint/)
  assert.deepEqual(b.calls,[['load',1,true]])
  let n=0
  const c=fixture([])
  c.io.inventory=()=>({completed:n++})
  assert.throws(()=>optimize(parse('camp --write'),c.io),/already exists/)
  assert.deepEqual(c.calls,[])
  const t={initialHash:'a',baseline:0,hash:'b',score:.5}
  assert.throws(()=>gains([{...t,score:.4}],[t]),/regression/)
  assert.throws(()=>gains([{...t,hash:'c'}],[t]),/without improving/)
  assert.throws(()=>gains([{...t,initialHash:'z'}],[t]))
})
