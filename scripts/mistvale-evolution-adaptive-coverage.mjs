// Diagnose search stagnation on the same hard cases. Use only recorded
// legal opportunities, not hypothetical options from a different board.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,save,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'

const dir=join(root,'training/mistvale/evolution/adaptive/hard')
export function coverage(records){
  const groups={},seen=new Set()
  const group=name=>groups[name]??={offers:0,considered:0,first:0,last:0}
  const key=(i,t)=>[i,t.at,t.choice].join('/')
  for(const [i,t] of records.entries()){
    if(i){
      assert.ok(t.parent>=0&&t.parent<i)
      const id=key(t.parent,t.move)
      assert.ok(seen.delete(id),'Missing or repeated proposal')
      const g=group(t.move.family)
      g.considered++
      if(i<=6)g.first++
      else g.last++
    }
    for(const q of t.options){
      const id=key(i,q)
      assert.ok(!seen.has(id))
      seen.add(id)
      group(q.family).offers++
    }
  }
  return {remaining:seen.size,groups}
}
export function combine(rows){
  const groups={}
  for(const t of rows){
    for(const [name,obs] of Object.entries(t.groups)){
      const total=groups[name]??={maps:0,skipped:0,offers:0,considered:0,lateOnly:0}
      total.maps++
      if(!obs.considered)total.skipped++
      if(!obs.first&&obs.last)total.lateOnly++
      total.offers+=obs.offers
      total.considered+=obs.considered
    }
  }
  return groups
}
export function diagnose(verify=false){
  const cfg=read(join(dir,'config.json')),key=digest(cfg)
  const short=read(join(dir,'until-6.json')),long=read(join(dir,'until-12.json'))
  assert.equal(short.key,key)
  assert.equal(long.key,key)
  assert.equal(short.games.length,cfg.tasks.length)
  assert.equal(long.games.length,cfg.tasks.length)
  const solved=[],remaining=[]
  for(const [index,task] of cfg.tasks.entries()){
    const id=task.stage+'-'+task.i
    const a=short.games[index].plain,b=long.games[index].plain
    if(a.win){assert.deepEqual(a,b);continue}
    let link=digest([key,task,'plain'])
    const records=[]
    for(let k=0;k<=b.attempts;k++){
      const item=packed(join(dir,'games',id,'plain-'+k+'.json.gz'))
      assert.equal(item.prev,link)
      link=digest([link,item.data,item.cost])
      assert.equal(link,item.hash)
      if(k===a.attempts)assert.equal(link,a.link)
      records.push(item.data)
    }
    assert.equal(link,b.link)
    assert.equal(b.win,records.at(-1).outcome.win)
    const info=coverage(records)
    if(b.win){
      const chain=[]
      let j=records.length-1
      while(j>0){
        const {parent,edit,move}=records[j]
        const command=o=>o.action?.[0]??{name:o.name,span:o.x.span}
        chain.unshift({trial:j,round:edit.round,family:move.family,
          before:command(edit.natural),after:command(edit.a)})
        j=parent
      }
      solved.push({id,chain})
    }else remaining.push({id,...info})
  }
  const groups=combine(remaining)
  const report={source:version([import.meta.url]),before:digest(short),after:digest(long),solved,
    unresolved:remaining.length,groups,remaining}
  const path=join(dir,'coverage-12.json')
  if(verify||existsSync(path))assert.equal(digest(read(path)),digest(report))
  else save(path,report)
  return {solved,groups}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(diagnose(values.verify)))
}
