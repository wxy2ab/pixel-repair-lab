// Budget of one choice per original game. Oracle and uniform expectation
// are diagnostics only. Freeze a model before observing the next block.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,setup} from './mistvale-evolution-fork-panel.mjs'
import {fit,examples,predict,distribution} from './mistvale-evolution-fork-learn.mjs'

export function rank(table,row){
  const candidates=[]
  for(const {point} of row.cases){
    for(const arm of Object.keys(point.options)){
      const {expected,priority,count}=predict(table,row.original.win,point,arm)
      candidates.push({arm,offset:point.offset,expected,priority,count})
    }
  }
  return candidates.sort((a,b)=>b.priority-a.priority)
}
export function assess(model,rows){
  const outcomes=rows.map(row=>{
    const choices=rank(model,row)
    const result=p=>row.cases.find(c=>c.point.offset===p.offset&&c.results[p.arm])?.results[p.arm]
    const trials=choices.map(result)
    const original=row.original.win
    const top=trials[0]??row.original
    return {i:row.i,seat:row.seat,players:row.players,original,choices,
      first:top.win,firstHash:top.hash,all:trials.some(t=>t.win),
      uniform:trials.length?trials.filter(t=>t.win).length/trials.length:+original,
      priority:(trials[choices.findIndex(t=>t.arm==='formation')]??top).win}
  })
  function stats(data){
    const sum=f=>data.reduce((s,t)=>s+Number(f(t)),0)
    return {n:data.length,eligible:sum(t=>!!t.choices.length),original:sum(t=>t.original),
      learned:sum(t=>t.first),uniformExpected:sum(t=>t.uniform),
      formationFirst:sum(t=>t.priority),oracleWithOriginal:sum(t=>t.original||t.all)}
  }
  return {overall:stats(outcomes),failed:stats(outcomes.filter(t=>!t.original)),
    won:stats(outcomes.filter(t=>t.original)),outcomes}
}
export function benchmark({group='7',count=1,verify=false}={}){
  assert.ok(group==='7'&&Number.isSafeInteger(count)&&count>=1&&count<=4)
  const env=setup(group)
  write(env.dir,'config',env.config,true)
  const training=[],history=[],samples=[],rows=[]
  const dir=join(home,group,'bench')
  const revision=version([import.meta.url,'mistvale-evolution-fork-learn.mjs'])
  for(let block=0;block<count;block++){
    const table=fit(samples)
    const model={key:env.key,revision,training:training.slice(),table}
    if(block)write(dir,'before-'+block,model,true)
    const book=read(join(env.dir,'block-'+block+'.json'))
    assert.equal(book.key,env.key)
    assert.equal(book.block,block)
    assert.equal(book.hash,digest(book.rows))
    assert.deepEqual(book.rows.map(({i,players,seat})=>({i,players,seat})),env.db.tasks.slice(block*32,block*32+32))
    if(block){
      const score=assess(table,book.rows)
      history.push({block,model:digest(model),source:book.hash,...score})
      console.log(JSON.stringify({block,failed:score.failed,won:score.won}))
    }
    rows.push(...book.rows)
    for(const row of book.rows)for(const {point,results} of row.cases)
      samples.push(...examples('7-'+row.i,point,results))
    training.push(book.hash)
    write(dir,'before-'+(block+1),{key:env.key,revision,training:training.slice(),table:fit(samples)},verify)
  }
  const stats=distribution(rows.flatMap(r=>r.cases))
  const summary={count,history,stats,training,revision}
  write(dir,'through-'+(count-1),summary,verify)
  console.log(JSON.stringify(Object.fromEntries(Object.entries(stats).map(([k,g])=>[k,g.all]))))
  return summary
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'}}})
  benchmark({...v,count:Number(v.count??1)})
}
