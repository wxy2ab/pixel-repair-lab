// Compare search orderings on the same menu and the same number of
// completed continuations. Only previously committed maps teach the
// conditional response to a failed first attempt.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-fork-panel.mjs'
import {panel} from './mistvale-evolution-fork-optimize.mjs'
import {rank} from './mistvale-evolution-fork-benchmark.mjs'

const dir=join(home,'7','sequence')
const root=join(home,'7','bench')
const key=arms=>arms.toSorted().join('+')
export function conditional(rows){
  const table={}
  for(const r of rows){
    if(r.original.win)continue
    const results=r.cases.flatMap(c=>Object.entries(c.results).filter(([name])=>name!=='original'))
    const losses=results.filter(([,v])=>!v.win).map(([k])=>k)
    for(let mask=0;mask<2**losses.length;mask++){
      const prior=losses.filter((s,i)=>mask&(1<<i))
      for(const [arm,t] of results)if(!prior.includes(arm)){
        const prefix=key(prior)+'/'+arm
        for(const ref of [prefix,prefix+'/'+r.players]){
          const x=table[ref]??={n:0,wins:0}
          x.n++
          x.wins+=t.win
        }
      }
    }
  }
  return table
}
export function order(proposals,table,players){
  // This is the path when every previous attempt failed. Stop after the
  // first confirmed win in actual use. Keep the first proposal unchanged.
  if(!proposals.length)return []
  const queue=proposals.slice(1),path=[proposals[0]],missed=[path[0].arm]
  while(queue.length){
    function score(c){
      const prefix=key(missed)+'/'+c.arm
      const all=table[prefix],local=table[prefix+'/'+players]
      const prior=Math.max(.01,Math.min(.99,c.expected))
      const p=((all?.wins??0)+6*prior)/((all?.n??0)+6)
      return ((local?.wins??0)+12*p)/((local?.n??0)+12)
    }
    queue.sort((a,b)=>score(b)-score(a))
    const next=queue.shift()
    path.push(next)
    missed.push(next.arm)
  }
  return path
}
export function evaluate(rows,table,extra){
  const data=[]
  for(const r of rows)if(!r.original.win){
    const a=rank(table,r),b=order(a,extra,r.players)
    const lookup=p=>r.cases.find(c=>c.point.offset===p.offset&&c.results[p.arm]).results[p.arm]
    const results=a.map(lookup),n=results.length,count=results.filter(t=>t.win).length
    const walk=list=>{
      let spent=0,actions=0
      for(const p of list){
        const t=lookup(p)
        spent++
        actions+=t.actions
        if(t.win)return {solved:true,spent,actions}
      }
      return {solved:false,spent,actions}
    }
    let missed=1
    const budgets=[1,2,3,4].map(k=>{
      if(k<=n)missed*=Math.max(0,n-count-k+1)/(n-k+1)
      return {k,uniform:1-missed,regular:walk(a.slice(0,k)),conditional:walk(b.slice(0,k))}
    })
    data.push({i:r.i,players:r.players,before:a.map(p=>p.arm),after:b.map(p=>p.arm),budgets})
  }
  const stats=[1,2,3,4].map(k=>{
    const d=data.map(t=>t.budgets[k-1])
    const sum=f=>d.reduce((s,t)=>s+Number(f(t)),0)
    const arm=name=>({solved:sum(t=>t[name].solved),spent:sum(t=>t[name].spent),actions:sum(t=>t[name].actions)})
    return {k,maps:d.length,regular:arm('regular'),conditional:arm('conditional'),uniform:sum(t=>t.uniform),
      gained:sum(t=>t.conditional.solved&&!t.regular.solved),lost:sum(t=>t.regular.solved&&!t.conditional.solved)}
  })
  return {stats,data}
}
export function sequence({count=3,verify=false}={}){
  assert.ok(Number.isSafeInteger(count)&&count>=1&&count<=4)
  const revision=version([import.meta.url,'mistvale-evolution-fork-benchmark.mjs','mistvale-evolution-fork-learn.mjs'])
  const history=[],rows=[],training=[]
  for(let i=0;i<count;i++){
    const {book}=panel('7',i)
    if(i){
      const frozen=read(join(root,'before-'+i+'.json'))
      assert.deepEqual(frozen.training,training)
      const extra=read(join(dir,'before-'+i+'.json'))
      const scores=evaluate(book.rows,frozen.table,extra.table)
      const record={block:i,model:digest(frozen),conditional:digest(extra),source:book.hash,...scores}
      write(dir,'block-'+i,record,verify)
      history.push(record)
      console.log(JSON.stringify({i,second:scores.stats[1]}))
    }
    rows.push(...book.rows)
    training.push(book.hash)
    write(dir,'before-'+(i+1),{revision,training,table:conditional(rows)},verify)
  }
  return history
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'}}})
  sequence({...v,count:Number(v.count??3)})
}
