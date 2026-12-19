import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {root,packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {raid,target} from '../scripts/mistvale-evolution-pivot-hard-raid.mjs'
import {raid as controlled,select} from '../scripts/mistvale-evolution-pivot-hard-compare.mjs'
import {previous,home} from '../scripts/mistvale-evolution-pivot-hard-source.mjs'
import {groups} from '../scripts/mistvale-evolution-pivot-hard-archive.mjs'
const key='de8dd967a7767334eecdb67a3688aca4ca79d66151a29ee8092fd2b93b7cf7a4'
const receipt=read(join(home,'recovery',key,'receipt.json'))
const folder=join(home,'replay','d09834469ad03aaaeeefd677beeec2ce26f4cace9e0f8403a1a339cd6f4b4265')
const detail=name=>read(join(folder,name+'.json'))
test('A visible larger force can outweigh a modest distance difference',()=>{
  const M={distance:(a,b)=>Math.abs(a.x-b.x)}
  const unit=(side,x,hp,id,type='leader')=>({x,side,hp,id,type})
  const near=unit(1,4,32,'near'),far=unit(2,5,32,'far')
  const frame={units:[near,far,unit(0,0,40,'base')]}
  assert.equal(target(M,frame,true).id,'far')
  assert.equal(select(M,frame,{nearest:true}).id,'near')
  frame.units.push(unit(1,4,80,'veteran','archer'))
  assert.equal(target(M,frame,true).id,'near')
  assert.equal(target(M,{units:[near,far]},true),undefined)
})
test('The target choice fork uses the same dispatch and shooting controller',()=>{
  assert.equal(String(controlled),String(raid).replace('target(M,frame,spec.remote)','select(M,frame,spec)'))
  const sample=packed(join(home,groups.raid,'half','2-52.json.gz'))
  const alt=packed(join(home,groups.compare,'near','2-52.json.gz'))
  const entries=receipt.attempts.filter(t=>['pivot-compare-near','pivot-raid-half'].includes(t.mode))
  assert.equal(entries.length,2)
  assert.equal(entries[0].first,entries[1].first)
  assert.equal(entries[0].parent,entries[1].parent)
  assert.deepEqual(sample.data.trace.slice(0,entries[0].first),alt.data.trace.slice(0,entries[0].first))
  assert.notEqual(sample.log[0].goal,alt.log[0].goal)
  assert.equal(sample.log.filter(t=>t.round===7).length,5)
  assert.equal(alt.log.filter(t=>t.round===7).length,5)
})
test('Only one of the 22 attempts changes the recovered cohort',()=>{
  const {key:saved,...book}=read(join(root,receipt.index))
  assert.equal(saved,key)
  assert.equal(digest(book),key)
  assert.equal(book.previous,previous)
  assert.deepEqual(book.training,{total:1024,before:1013,after:1014})
  assert.deepEqual(book.added,['2-52'])
  assert.equal(book.remaining.length,10)
  assert.equal(book.attempts.length,22)
  assert.equal(book.extra.length,1)
  const t=book.attempts.find(a=>a.result.win)
  assert.deepEqual(read(join(root,t.proof)),{key:t.key,link:t.link})
  assert.equal(t.mode,'pivot-raid-half')
  assert.equal(book.extra[0].result.hash,t.result.hash)
})
test('A surviving opposing unit finished the other commander after our assault',()=>{
  const rows=detail('rows'),summary=detail('summary')
  assert.equal(rows.length,25)
  assert.equal(digest(rows),summary.hash)
  for(const t of rows)assert.equal(digest(detail(t.id+'-'+t.label)),t.hash)
  const win=detail('2-52-raid-half')
  const original=packed(join(home,groups.raid,'half','2-52.json.gz'))
  const archive=packed(join(root,receipt.winners[0].file))
  assert.equal(original.link,win.link)
  assert.equal(archive.origin.source,win.link)
  assert.deepEqual(archive.data.trace,original.data.trace)
  assert.equal(original.data.hash,'d55cf46b1d352be81e451d7c45512f846ce6ec0c6a4136f77d918bda92e67944')
  assert.deepEqual(win.result.outAt,[27,25,null])
  assert.deepEqual(win.result.remnantTurns,[6,2,0])
  assert.deepEqual(win.attacks.filter(t=>!t.after).map(t=>t.offset),[1449,1668])
  assert.deepEqual(win.attacks.filter(t=>!t.after).map(t=>[t.r,t.seat,t.defender]),[[21,2,0],[24,0,1]])
  assert.deepEqual(win.result.survivors,[0,0,27])
  assert.equal(win.result.losses[2],30)
  assert.equal(win.result.hp[2],1074)
  assert.equal(win.result.lordHP[2],56)
})
