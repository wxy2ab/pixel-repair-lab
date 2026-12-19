import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment,packed} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {get,baseline,design} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,id,book} from './mistvale-evolution-harbor-games.mjs'
import {book as defend} from './mistvale-evolution-harbor-defend.mjs'
import {book as bank} from './mistvale-evolution-harbor-bank.mjs'
import {encounter,describe} from './mistvale-evolution-harbor-contact.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'

const url=new URL(import.meta.url),revision=version([url.href,'mistvale-v138-ffa.mjs',
  'mistvale-evolution-harbor-contact.mjs','mistvale-evolution-pivot-source.mjs'])
const tag='harbor-signals/'+revision
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input()
  installKnownForts(M)
  await batch(url,tag,null,({t,menu})=>{
    const src=fetch(t),old=baseline(t,src).data
    const {i,index,players,seat}=t
    const town=src.proof.row.config.townLimits?.actions??0
    return [{name:'base',score:t.source},...menu].map(({file,score,name,link})=>{
      let data=old
      if(file){
        const c=packed(file)
        assert.equal(c.link,link)
        assert.equal(c.link,digest([c.request,c.game]))
        data=c.game.data
      }
      assert.deepEqual(score,terminal(data,seat))
      assert.equal(data.combat,old.combat)
      return {i,index,seat,players,town,name,win:score.win,hash:score.hash,...encounter(M,src,data)}
    })
  })
}

export function source(kind){
  const ts=Array.from({length:10},(_,j)=>design(33+j)).flatMap(t=>t.tasks)
  const references=[],menu=new Map(ts.map(t=>[id(t),[]]))
  assert.ok(['base','standard','reserve'].includes(kind))
  for(const read of kind==='standard'?[book,defend]:kind==='reserve'?[bank]:[]){
    const g=read()
    references.push([g.key,g.summary.hash])
    for(const t of g.rows)for(const [name,{link}] of Object.entries(t.trials)){
      const file=join(g.dir,name,t.i+'-'+t.seat+'.json.gz')
      menu.get(id(t)).push({file,name,link,score:t.results[name]})
    }
  }
  const jobs=ts.filter(t=>kind==='base'||menu.get(id(t)).length).map(t=>({t,menu:menu.get(id(t))}))
  const plan={kind,revision,engine:environment(),references,order:digest(jobs)}
  const key=digest(plan),dir=join(home,'signals',key)
  return {plan,key,dir,jobs}
}
export function read(kind){
  const g=source(kind),rows=get(g.dir,'rows'),summary=get(g.dir,'summary')
  assert.deepEqual(g.plan,get(g.dir,'plan'))
  assert.equal(summary.key,g.key)
  assert.equal(digest(rows),summary.hash)
  return {...g,rows,summary}
}
export function stats(rows){
  const modes={}
  for(const [name,subset] of Map.groupBy(rows,t=>t.name))for(const open of [true,false]){
    const group=subset.filter(t=>!t.town===open)
    if(!group.length)continue
    modes[name+(open?'Open':'Limited')]={all:describe(group),
      ...Object.fromEntries([2,3,4].map(n=>[n,describe(group.filter(t=>t.players===n))]))}
  }
  return modes
}
export async function run(kind,verify=false){
  const {plan,key,dir,jobs}=source(kind)
  write(dir,'plan',plan,verify)
  const rows=(await batch(url,tag,jobs,null,Number(process.env.HARBOR_WORKERS||2))).flat()
  const summary={key,hash:digest(rows),modes:stats(rows)}
  for(const [k,v] of Object.entries({rows,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({kind,key,records:rows.length}))
}
if(isMainThread&&import.meta.main)await run(process.argv[2],process.argv.includes('--verify'))
