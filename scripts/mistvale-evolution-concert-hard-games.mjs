import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {home as archive,trials,options} from './mistvale-evolution-sequence-hard-games.mjs'
import {restricted} from './mistvale-evolution-sequence-hard-menu.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {home} from './mistvale-evolution-concert-hard-search.mjs'
import {encounter} from './mistvale-evolution-concert-hard-policy.mjs'
export {options,home}
export const previous='6546ef35bffe2f9d1a4ba4716f0d1bcb05cd47b20e6b3773675f517a346c4439'
export const windowKey='625b9e2541b1d56594d33371dce4888d158fcb862ea83fc97ad7af728e58680b'
const revision=version([import.meta.url,...['sequence-hard-games','sequence-hard-menu','sequence-volley',
  'concert-hard-policy','concert-hard-search','crossfire-hard-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function local(){
  const dir=join(home,'local',windowKey)
  const plan=read(join(dir,'plan.json')),rows=read(join(dir,'rows.json')),summary=read(join(dir,'summary.json'))
  assert.equal(digest(plan),windowKey)
  assert.deepEqual(summary,{key:windowKey,n:rows.length,hash:digest(rows)})
  const {link,data,log}=packed(join(archive,plan.base,plan.arm,plan.id+'.json.gz'))
  assert.equal(link,plan.link)
  const parent=read(join(archive,plan.base,'plan.json'))
  assert.equal(digest(parent),plan.base)
  const task=parent.targets.find(t=>t.arm===plan.arm)
  assert.equal(link,digest([digest([plan.base,task]),data,log]))
  return {plan,rows,data}
}
export function rally(M,ctx,model,task,log){
  const prior=restricted(M,ctx,model,task,log)
  const {spec,start}=task
  return v=>{
    if(v.round!==start+spec.delay)return prior(v)
    const op=encounter(M,v,spec)
    let driver
    return {next(live=v){
      if(!driver){
        const t=op(live)
        if(t){
          const {a,reason,...info}=t
          return send(ctx,log,live.round,a,reason,info)
        }
        driver=prior(live)
      }
      return driver.next(live)
    }}
  }
}
export function campaign(play,choices,source,opts){
  const {plan,rows,data}=local()
  const tasks=choices.map(([arm,pick,branch,extra])=>{
    const {ranks,hp}=rows[pick].leaves[branch]
    assert.equal(hp,0)
    return {id:plan.id,arm,offset:1,spec:{span:3,radius:5,delay:6,pick,branch,ranks,extra:extra??null}}
  })
  const book=trials(play,tasks,digest([revision,source,previous,windowKey]),opts)
  for(const t of book.all){
    const {pick,branch}=t.task.spec,src=rows[pick]
    const line=[...src.moves,src.buff,...src.leaves[branch].line]
    const copy=packed(t.file).data.trace
    assert.deepEqual(copy.slice(0,plan.cut),data.trace.slice(0,plan.cut))
    assert.deepEqual(copy.slice(plan.cut,plan.cut+line.length).map(t=>t[2]),line)
  }
  return book
}
export const sets={first:[[0,0],[0,1],[7,0],[2,0],[8,0]],more:[[0,2],[0,3],[0,4],[0,6],[0,7]]}
export function run({group='first',...opts}={}){
  return campaign(rally,sets[group].map((pair,i)=>['concert-'+group+i,...pair]),revision,opts)
}
if(import.meta.main)run(options())
