// Compare post-game schedules on sealed training panels. The comparison
// at a fixed number of games and the command-capped prefix are separate.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,digest,save,home,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {revision as parent,root as source} from './mistvale-evolution-inlet-purse.mjs'
import {fitExtra,schedule,strategies,context} from './mistvale-evolution-inlet-purse-pool.mjs'

assert.equal(parent,'57c769399ac429ab8e7f6b81e570ce58b18c06b965f3233fc45408e8ca0d8428')
const revision=digest([parent,...['pool','reserve'].map(k=>readFileSync(
  new URL('./mistvale-evolution-inlet-purse-'+k+'.mjs',import.meta.url),'utf8'))])
export const root=join(home,'purse-reserve',revision)
const id=(i,s)=>i+'/'+s
const forward=201
const score=t=>2*t.rescued+t.upgraded-.04*t.repeat
export function choose(reports,index){
  assert.ok(reports.every(r=>r.index<index))
  const recent=reports.slice(-4)
  const net=recent.reduce((n,r)=>n+score(r.stats.balanced.final)-score(r.stats.rotate.final),0)
  return {choice:recent.length===4&&net<0?'rotate':'balanced',net:Math.round(net*100)/100}
}
export function replay(head,rows,choice){
  const records=new Map(rows.map(t=>[id(t.i,t.seat),t.results]))
  assert.equal(records.size,rows.length)
  const tasks=rows.map(context),stats={},plans={}
  for(const style of Object.keys(strategies)){
    const run=schedule(tasks,head,style,
      (i,seats)=>seats.map(s=>records.get(id(i,s)).base),
      (i,s,a)=>records.get(id(i,s))[a])
    const [core,half,final]=run.checkpoints
    assert.deepEqual([core.games,half.games,final.games],[168,192,216])
    assert.ok(run.capped.commands<=run.limit)
    for(const [j,s] of run.rows.entries()){
      const ref=rows[j]
      assert.deepEqual([s.i,s.seat],[ref.i,ref.seat])
      assert.deepEqual(s.arms.slice(0,3).sort(),[...ref.search.fixed.tried].sort())
    }
    assert.equal(core.solved,rows.filter(t=>t.search.fixed.win).length)
    assert.equal(core.better,rows.filter(t=>t.search.fixed.better).length)
    assert.equal(final.solved,core.solved+final.rescued)
    if(stats.rotate)assert.deepEqual(stats.rotate.core,core)
    stats[style]={core,half,final,capped:run.capped}
    plans[style]=run
  }
  stats.auto=stats[choice]
  return {stats,plans}
}
function total(reports){
  const summary={}
  for(const {stats} of reports)for(const [k,blocks] of Object.entries(stats)){
    const dst=summary[k]??={}
    for(const [stage,row] of Object.entries(blocks)){
      const acc=dst[stage]??={}
      for(const [f,n] of Object.entries(row))acc[f]=(acc[f]??0)+n
    }
  }
  return summary
}
export async function run(through,mode){
  assert.ok(Number.isInteger(through)&&through>=184&&through<=210&&['run','follow','verify'].includes(mode))
  const verify=mode==='verify',done=verify?()=>{}:lock(root)
  try{
    const history=[],reports=[]
    let chain=revision,upstream=parent
    console.log(JSON.stringify({revision,through,mode}))
    for(let index=184;index<=through+1;index++){
      const head=fitExtra(history,index),automatic=choose(reports,index)
      const plan={revision,index,forward,chain,upstream,automatic,model:digest(head),split:'search'}
      const key=digest(plan),dir=join(root,String(index),key),name='batch-'+index
      save(dir,'plan',plan,verify)
      save(dir,'model',head,verify)
      save(root,'ready-'+index,{key,chain,upstream},verify)
      if(index>through)break
      const file=join(source,name+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(source))await wait(30000)
      if(mode==='follow'&&!existsSync(file))break
      const parentReport=get(source,name),d=join(source,String(index),parentReport.key)
      const prior=get(d,'plan'),rows=get(d,'rows')
      assert.deepEqual([prior.split,prior.revision,prior.chain,digest(prior),digest(rows),rows.length],
        ['search',parent,upstream,parentReport.key,parentReport.hash,72])
      assert.ok(rows.every(t=>t.index===index))
      const {stats,plans}=replay(head,rows,automatic.choice)
      const closed=existsSync(join(root,name+'.json'))
      save(dir,'schedules',plans,verify||closed)
      upstream=digest(parentReport)
      const batch={key,index,stats,hash:digest(plans),upstream,automatic}
      reports.push(batch)
      const report={...batch,total:total(reports),forward:total(reports.filter(t=>t.index>=forward))}
      save(root,name,report,verify||closed)
      chain=digest(report)
      history.push(...rows)
      console.log(JSON.stringify({index,automatic,solved:Object.values(stats).map(t=>t.final.solved)}))
    }
  }finally{done()}
}
if(import.meta.main)await run(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
