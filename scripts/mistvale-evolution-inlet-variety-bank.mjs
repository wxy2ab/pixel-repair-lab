import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {training as prior} from './mistvale-evolution-inlet-training.mjs'
import {profiles,select} from './mistvale-evolution-inlet-variety-plan.mjs'
import {home as previous} from './mistvale-evolution-inlet-training.mjs'

const home=join(previous,'..','inlet-variety-bank')
const digest=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const read=k=>JSON.parse(readFileSync(join(home,k+'.json')))
function save(name,t,verify){
  if(!verify&&!existsSync(join(home,name+'.json'))){
    mkdirSync(home,{recursive:true})
    writeFileSync(join(home,name+'.json'),JSON.stringify(t)+'\n',{flag:'wx'})
  }
  assert.equal(digest(read(name)),digest(t))
}
export async function reserve(verify,follow=false){
  const old=prior(),past=profiles(old.maps)
  save('past',past,verify)
  console.log(JSON.stringify({start:past.length}))
  const path=join(previous,'..','inlet-continuation-bank','verified.json')
  while(follow&&!existsSync(path))await wait(10000)
  const {training,history}=await import('./mistvale-evolution-inlet-continuation-bank.mjs')
  const source=training(),all=history()
  const {maps}=source
  assert.equal(all.key,source.key)
  assert.deepEqual([new Set(all.excluded).size,new Set(all.seeds).size],[36048,27540])
  const candidates=profiles(maps)
  const stats=select(past,candidates)
  const plan={schema:1,split:'search',prior:old.key,source:source.key,history:digest(past),...stats}
  const proof={key:digest(plan),source:source.key,maps:stats.queue.length,seats:maps.reduce((n,m)=>n+m.players,0)}
  save('manifest',plan,verify)
  save('verified',proof,verify)
  return {...proof,inventory:stats.inventory,planned:stats.planned,first:stats.checkpoints[0],last:stats.checkpoints.at(-1)}
}
export async function queue(){
  const {training}=await import('./mistvale-evolution-inlet-continuation-bank.mjs')
  const all=training(),p=read('manifest'),proof=read('verified')
  assert.deepEqual([digest(p),p.split,p.prior,p.source,proof.source,p.history,p.queue.length,proof.maps,proof.seats],
    [proof.key,'search',prior().key,all.key,all.key,digest(read('past')),1080,1080,3240])
  const ids=new Map(all.maps.map(t=>[t.i,t]))
  const maps=p.queue.map(t=>{
    const m=ids.get(t.i)
    assert.equal(m.index,t.index)
    ids.delete(t.i)
    return m
  })
  assert.equal(ids.size,0)
  return {key:proof.key,maps}
}
if(import.meta.main){
  const cmd=process.argv[2]
  assert.ok(['--verify','--reserve','--follow'].includes(cmd))
  console.log(JSON.stringify(await reserve(cmd==='--verify',cmd==='--follow')))
}
