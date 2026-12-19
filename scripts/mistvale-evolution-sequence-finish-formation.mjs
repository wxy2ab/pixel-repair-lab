import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {home} from './mistvale-evolution-sequence-hard-games.mjs'
import {contest,options} from './mistvale-evolution-sequence-finish-group.mjs'
const keys=Object.fromEntries([0,1,2,3,4,5].map(i=>[String(i),'bc0c3d2191a3b42dba5f0b04a903b8319de9cf87281f4440012a6dc21ffccd27']))
export function selected(group){
  const key=keys[group],dir=join(home,'finish-search',key)
  const plan=read(join(dir,'plan.json')),summary=read(join(dir,'summary.json'))
  assert.equal(digest(plan),key)
  assert.equal(summary.key,key)
  const t=summary.rows.find(t=>t.pick===Number(group))
  const moves=read(join(dir,'pick-'+t.pick+'.json'))
  assert.equal(digest(moves),t.hash)
  const best=moves[0]
  assert.equal(best.hp,0)
  return {plan,t,chosen:[best]}
}
export function run({group='0',...opts}={}){
  const {plan,t,chosen}=selected(group)
  const result=contest(chosen.map(u=>[t.pick,u.ranks]),'formation-'+group,import.meta.url,opts)
  const ref=packed(join(home,plan.base,'volley-0','6-39.json.gz'))
  assert.equal(plan.link,ref.link)
  for(const [i,game] of result.all.entries()){
    const {data}=packed(game.file),n=plan.mark.offset
    const line=[t.action.move,t.buff,...chosen[i].line]
    assert.deepEqual(data.trace.slice(0,n),ref.data.trace.slice(0,n))
    assert.deepEqual(data.trace.slice(n,n+line.length).map(u=>u[2]),line)
  }
  return result
}
if(import.meta.main)run(options())
