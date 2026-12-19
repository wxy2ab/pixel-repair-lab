// Delayed diagnostics only. Match actual hostile commands to the
// observer's earlier public unit rows without inferring private stock.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home,setup,panel} from './mistvale-evolution-pressure-data.mjs'

const revision=version([import.meta.url,...['pressure','pressure-data','runtime'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'items',revision)
export function attackers(M,trace,offset,seat){
  assert.equal(trace[offset][0],seat)
  assert.equal(trace[offset][2].kind,'end')
  const stock=new Map(),targets=new Map()
  for(let j=offset+1;j<trace.length;j++){
    const [k,r,a]=trace[j]
    if(k===seat)break
    const key=[k,r,a.id].join('/')
    if(a.kind==='use'){
      if(!stock.has(key))stock.set(key,[])
      stock.get(key).push(a.item)
    }
    if(!(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill].kind==='attack'))continue
    if(!targets.has(a.target))targets.set(a.target,[])
    targets.get(a.target).push({key,items:[...stock.get(key)??[]]})
  }
  return targets
}
export function tally(points){
  const n=f=>points.filter(f).length
  return {n:points.length,focus:n(t=>t.focus),missing:n(t=>t.lost),
    fog:n(t=>t.fog),elixir:n(t=>t.elixir),skyhorn:n(t=>t.skyhorn),
    either:n(t=>t.elixir||t.skyhorn),twice:n(t=>t.twice),repeat:n(t=>t.repeat),
    both:n(t=>t.elixir&&t.skyhorn)}
}
export function inspect({verify=false}={}){
  const M=runtime(),source=[],points=[],maps=new Set()
  let units=0
  for(const index of [3,4,5,6]){
    const db=setup(index),set=panel(index)
    source.push(set.summary.hash)
    for(const job of db.jobs){
      maps.add(job.terrain)
      const {data,link}=packed(job.source)
      assert.equal(link,job.link)
      assert.equal(link,digest([job.prior,job.task,data]))
      const game=data.shared??data.base
      assert.equal(game.hash,job.hash)
      const periods=set.games[job.j].periods
      for(const p of periods){
        units+=p.rows.length
        const targets=attackers(M,game.trace,p.offset,job.seat)
        for(const {id,x,hits,y} of p.rows){
          const records=targets.get(id)??[]
          assert.equal(hits,records.length)
          if(!hits)continue
          const items=records.flatMap(t=>t.items)
          points.push({index,j:job.j,round:p.round,id,chief:x.chief,near:x.near,fog:x.fog,
            elixir:+items.includes('elixir'),skyhorn:+items.includes('skyhorn'),
            twice:+records.some(t=>t.items.filter(k=>k==='elixir').length>=2),
            repeat:+(new Set(records.map(t=>t.key)).size<records.length),focus:y.focus,lost:y.lost})
        }
      }
    }
  }
  assert.equal(maps.size,144)
  const far=points.filter(t=>!t.near),chief=points.filter(t=>t.chief)
  const summary={revision,source,maps:maps.size,units,hash:digest(points),all:tally(points),
    far:tally(far),chief:tally(chief),farChief:tally(chief.filter(t=>!t.near)),
    farClear:tally(far.filter(t=>!t.fog)),focus:tally(points.filter(t=>t.focus))}
  write(dir,'summary',summary,verify||existsSync(join(dir,'summary.json')))
  console.log(JSON.stringify({dir,...summary}))
}
if(import.meta.main)inspect(parseArgs({options:{verify:{type:'boolean'}}}).values)
