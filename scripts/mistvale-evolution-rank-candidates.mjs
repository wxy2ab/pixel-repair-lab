// Observe the already sorted queue in a private import. The training driver,
// ordinary select/propose imports and historical records remain untouched.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {select} from './mistvale-evolution-relay-focus.mjs'
import {elect} from './mistvale-evolution-relay-policy.mjs'

const hash=s=>createHash('sha256').update(s.replaceAll('\r\n','\n')).digest('hex')
const frozen={
  'relay-focus':'aba4667dfc6092629c2aa64bf0b87de00edba14860727d163d43f647a6021ae1',
  'relay-learn':'e7d10718c2cc025bf6ff774d895e9e5712c9ffe5654e7c3792f9a116f67335fd',
  'relay-policy':'1c1b082e66655fdd485b4a4dbfc9c07d5636addeb391aedbf29bdc71d69694fb',
  'campaign-variants':'6dda8d3e9306b865f0f1fe19734c8aa1abe774bdb4a2ba1dc14d9b11736d283e'
}
for(const [name,expected] of Object.entries(frozen)){
  const url=new URL('./mistvale-evolution-'+name+'.mjs',import.meta.url)
  assert.equal(hash(readFileSync(url,'utf8')),expected,'Frozen source changed '+name)
}
const url=new URL('./mistvale-evolution-relay-learn.mjs?observe-rank-queue',import.meta.url).href
const hook=registerHooks({load(id,context,next){
  const mod=next(id,context)
  if(id!==url)return mod
  const text=mod.source.toString(),point='  queue.sort((a,b)=>b.score-a.score)'
  assert.equal(hash(text),frozen['relay-learn'])
  assert.equal(text.split(point).length,2)
  // Argument six belongs solely to this private copy, after its stable sort.
  return {...mod,source:text.replace(point,point+'\n  arguments[5](queue)')}
}})
let observed
try{observed=(await import(url)).propose}finally{hook.deregister()}

export function slate(row,model,config,step,index){
  assert.ok(Array.isArray(row)&&row.length&&row.every(t=>t.win===false),'Expected unsolved history')
  assert.ok(Number.isSafeInteger(step)&&step>0&&step%4===0&&Number.isSafeInteger(3*step),'Expected wide step')
  assert.ok(Number.isSafeInteger(index)&&index>=0,'Expected original task index')
  let queue
  const top=observed(row,model,config,3*step,index,q=>{queue=q.slice()})
  const {generated,skipped,refine,wide}=top
  assert.ok(wide&&!refine)
  assert.equal(queue.length,generated-skipped)
  const original=select(row,model,config,step,index)
  if(!queue.length){
    assert.equal(original.program,undefined,'Focus fell back outside the wide queue')
    return []
  }
  const moves=queue.map(m=>({...m,generated,skipped,refine,wide}))
  assert.deepEqual(moves[0],top)
  assert.deepEqual(top,original,'Focus ranking changed')
  return moves
}

// Preserve rank and object identity. Equal votes on observed histories do
// not guarantee identical future play, so grouping is never implicit.
export function voteGroups(row,moves){
  const groups=Map.groupBy(moves,({program})=>
    JSON.stringify(row.map(g=>g.events.map(e=>elect(program,e)))))
  return [...groups.values()]
}
