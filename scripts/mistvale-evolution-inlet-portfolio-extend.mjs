import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {read} from './mistvale-evolution-inlet-supply-fit.mjs'
import {root as input} from './mistvale-evolution-inlet-portfolio-fit.mjs'
import {adapt,measure,result} from './mistvale-evolution-inlet-portfolio-control.mjs'

const revision=version([...sources('mistvale-evolution-inlet-portfolio-extend.mjs')])
export const root=join(home,'portfolio-extend',revision)
export function run(verify){
  const release=verify?()=>{}:lock(root)
  try{
    const heads=get(input,'heads'),ticket=get(input,'ticket'),source=read()
    assert.deepEqual([digest(heads),get(input,'plan').input],[ticket.heads,source.seal])
    const history=[],reports=[]
    const plan={revision,input:digest(ticket),split:'search',usage:'retrospective',block:12}
    save(root,'plan',plan,verify)
    console.log(root)
    for(const name of ['calibration','replay']){
      const rows=source.block(...get(input,'plan')[name])
      const dir=join(root,name),selection=adapt(history)
      const data=measure(rows,heads),report=result(data,selection)
      const control=get(join(input,name),'report')
      for(const task of ['polish','rescue'])
        assert.deepEqual(data.stats[task].previous,control.results[task].previous.equal)
      const groups=[...Map.groupBy(rows,t=>t.i).values()],blocks=[]
      assert.equal(groups.length%12,0)
      for(let j=0;j<groups.length;j+=12){
        const choice=adapt(history),cut=groups.slice(j,j+12).flat()
        const part=measure(cut,heads)
        blocks.push(result(part,choice))
        history.push(part.stats)
      }
      for(const [k,v] of Object.entries({...data,report,blocks}))save(dir,k,v,verify)
      reports.push({name,report,blocks:digest(blocks)})
      console.log(name,selection)
      for(const [k,v] of Object.entries(data.stats))console.log(k,Object.fromEntries(
        Object.entries(v).map(([m,s])=>[m,[s.attempted,s.one,s.two,s.spent]])))
    }
    save(root,'summary',{plan:digest(plan),reports},verify)
  }finally{release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
