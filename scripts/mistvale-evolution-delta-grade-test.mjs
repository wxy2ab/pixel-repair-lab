import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {bonus,run} from './mistvale-evolution-delta-grade-roll.mjs'
import {choose,groups,names,shared} from './mistvale-evolution-delta-fit.mjs'

const win={win:true,rounds:16,losses:9}
const strong={win:true,rounds:11,losses:6}
assert.equal(bonus(win,strong),.12)
assert.equal(bonus(strong,win),-.12)
assert.equal(bonus(win,win),0)
assert.equal(bonus({...win,win:false},strong),0)
assert.equal(bonus(win,{...strong,win:false}),0)
run(true)
const key='17c11aeff6f45ca2ad06d8937a3f34a91c404c1ef6b7fc575abe282604a7c825'
const home=new URL('../training/mistvale/evolution/',import.meta.url)
const get=f=>JSON.parse(readFileSync(new URL(f+'.json',home),'utf8'))
const read=f=>get('delta-grade/'+key+'/'+f)
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const {inputs}=read('plan'),held=read('held')
let better=0,rescued=0
for(const {index,old,grade,train,n} of read('models')){
  const prior=inputs.filter(([j])=>j<index)
  assert.equal(hash(prior),train)
  assert.equal(n,prior.length*18)
  assert.notEqual(hash(old),hash(grade))
  const source=get('delta/panel/'+inputs[index-43][1]+'/rows')
  for(const [j,t] of source.entries()){
    const rec=held[(index-55)*18+j]
    const b=t.results.base
    if(b.win&&names.some(k=>{
      const r=t.results[k]
      return r.win&&r.rounds<=b.rounds&&r.losses<=b.losses&&(r.rounds<b.rounds||r.losses<b.losses)
    }))better++
    if(!b.win&&names.some(k=>t.results[k].win))rescued++
    const force=m=>({...m,floor:-10,threshold:0})
    for(const [name,m] of Object.entries({old,grade,openOld:force(old),openGrade:force(grade)})){
      const {first,final}=choose({reports:t.reports},m)
      assert.deepEqual(rec.choices[name],{first,final})
      assert.deepEqual(rec.results[name],t.results[final])
      if(first===final)continue
      const g=groups.find(arms=>arms.includes(first))
      assert.ok(g.includes(final)&&shared(t,g))
    }
  }
}
assert.deepEqual([better,rescued],[19,44])
console.log(JSON.stringify({better,rescued,decisions:held.length*4}))
