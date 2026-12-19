// Compare executions of the SAME plan on each seat. A second rollout is
// chosen before any results from this batch are opened. No deployment labels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {root as grid,alive,menu} from './mistvale-evolution-inlet-grid.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'

const revision=version([...sources('mistvale-evolution-inlet-grid-families.mjs')])
export const root=join(home,'families',revision)
export function styles(g){
  if(g.includes('/limited/'))return {economy:['caravan','foundry'],enlist:['guild','line']}
  if(g.startsWith('eliminate/'))return {raid:['raid','needle','late','relief']}
  if(g==='leaders/open/2')return {
    burst:['rapid','rider','band','short'],guard:['covered','shelter','detour','surprise']}
  return {followup:['wheel','chase','rampart','cache'],prepare:['stores','early','reserve']}
}
const count=(xs,f)=>xs.filter(f).length
const distinct=(xs,f)=>new Set(xs.map(f)).size
const rank=(xs,keys)=>xs.slice().sort((a,b)=>{
  for(const k of keys)if(a[k]!==b[k])return b[k]-a[k]
  return 0
})
// Rank by wins for the main route. The alternative specifically values
// wins on the main route's failures. Keep the full history for every arm.
export function choosePair(history,index,arms){
  assert.ok(history.every(t=>t.index<index))
  assert.ok(new Set(arms).size===arms.length&&arms.length>=2)
  const batches=distinct(history,t=>t.index)
  if(batches<3)return null
  const score=(a,ts)=>({
    arm:a,wins:count(ts,t=>t.results[a].win),
    batches:distinct(ts.filter(t=>t.results[a].win),t=>t.index),
    onTime:count(ts,t=>!t.results[a].timeout)
  })
  const board=rank(arms.map(a=>score(a,history)),['wins','batches','onTime'])
  const [main,second]=board.map(t=>t.arm)
  const failed=history.filter(t=>!t.results[main].win)
  const backup=rank(board.slice(1).map(({arm:a})=>({...score(a,failed),
    distinct:count(failed,t=>t.results[a].hash!==t.results[main].hash)
  })),['wins','batches','onTime','distinct'])
  return {batches,main,second,other:backup[0].arm,board,backup}
}
export function observe(t,arms,pair){
  const {results:r}=t,won=arms.filter(a=>r[a].win)
  const sample={options:arms.length,index:t.index,i:t.i,seat:t.seat,won,unique:distinct(arms,a=>r[a].hash),
    wins:distinct(won,a=>r[a].hash),timeouts:arms.filter(a=>r[a].timeout)}
  if(!pair)return sample
  const {main,second,other}=pair
  const retry=a=>({saved:!r[main].win&&r[a].win,
    repeat:!r[main].win&&r[main].hash===r[a].hash,timeout:!r[main].win&&r[a].timeout})
  return {...sample,mainWin:r[main].win,switched:other!==second,
    ranked:retry(second),complement:retry(other)}
}
export function summary(rows){
  const tests=rows.filter(t=>t.ranked),n=f=>count(tests,f)
  return {cases:rows.length,diverged:count(rows,t=>t.unique>1),
    mixed:count(rows,t=>t.wins>0&&t.wins<t.unique),multiple:count(rows,t=>t.wins>1),
    covered:count(rows,t=>t.wins>0),tested:tests.length,first:n(t=>t.mainWin),
    retries:n(t=>!t.mainWin),changedRetries:n(t=>!t.mainWin&&t.switched),
    byRank:n(t=>t.ranked.saved),byComplement:n(t=>t.complement.saved),
    extra:n(t=>t.complement.saved&&!t.ranked.saved),missed:n(t=>t.ranked.saved&&!t.complement.saved),
    rankRepeats:n(t=>t.ranked.repeat),complementRepeats:n(t=>t.complement.repeat),
    rankTimeouts:n(t=>t.ranked.timeout),complementTimeouts:n(t=>t.complement.timeout)}
}
function csv(index,rows,verify){
  const path=join(root,'through-'+index+'.csv')
  const txt=[Object.keys(rows[0]),...rows.map(r=>Object.values(r))].map(t=>t.join(',')).join('\r\n')+'\r\n'
  if(verify||existsSync(path))assert.equal(readFileSync(path,'utf8'),txt)
  else writeFileSync(path,txt,{flag:'wx'})
}
export async function compare(through,mode){
  assert.ok(Number.isInteger(through)&&through>=184&&through<=210)
  assert.ok(['verify','run','follow'].includes(mode))
  const verify=mode==='verify',done=verify?()=>{}:lock(root)
  try{
    const history=new Map(),accumulated=new Map(),maps=new Set()
    console.log(JSON.stringify({revision,through,mode}))
    for(let index=184;index<=through;index++){
      const name='batch-'+index,file=join(grid,name+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(grid))await wait(20000)
      if(mode==='follow'&&!existsSync(file))break
      const stamp=get(grid,name),dir=join(grid,String(index),stamp.grid),plan=get(dir,'plan')
      assert.deepEqual([digest(plan),stamp.index,plan.index,plan.config.split],[stamp.grid,index,index,'search'])
      const families=[],lines=[]
      for(const [group,tasks] of Map.groupBy(plan.tasks,t=>t.group)){
        const past=history.get(group)??[]
        for(const [style,arms] of Object.entries(styles(group))){
          assert.ok(arms.every(a=>menu(group).includes(a)))
          families.push({group,style,arms,pair:choosePair(past,index,arms)})
        }
        for(const {i} of tasks)assert.ok(!maps.has(i))
      }
      const panel=get(dir,'rows')
      assert.equal(digest(panel),stamp.hash)
      const ids=rows=>rows.map(t=>[t.i,t.seat,t.group])
      assert.deepEqual(ids(panel),ids(plan.tasks))
      assert.equal(new Set(panel.map(t=>t.i+'/'+t.seat)).size,108)
      for(const t of panel){
        assert.equal(t.index,index)
        maps.add(t.i)
      }
      for(const f of families){
        const {group,style,arms,pair}=f,key=group+'/'+style
        f.rows=panel.filter(t=>t.group===group).map(t=>observe(t,arms,pair))
        f.stats=summary(f.rows)
        if(!accumulated.has(key))accumulated.set(key,[])
        const all=accumulated.get(key)
        all.push(...f.rows)
        const s=summary(all)
        for(const arm of arms){
          const won=t=>t.won.includes(arm),alone=t=>won(t)&&t.won.length===1
          lines.push({group,style,arm,batches:index-183,seats:all.length,
            wins:count(all,won),timeout:count(all,t=>t.timeouts.includes(arm)),
            uniqueToArm:count(all,alone),onlyInBatches:distinct(all.filter(alone),t=>t.index),
            wonByAnotherWhenLost:count(all,t=>!won(t)&&t.wins>0),...s})
        }
      }
      for(const [g,ts] of Map.groupBy(panel,t=>t.group))history.set(g,[...(history.get(g)??[]),...ts])
      const stats=summary(families.flatMap(f=>f.rows)),total=summary([...accumulated.values()].flat())
      const threePlus=summary([...accumulated.values()].flat().filter(t=>t.options>=3))
      csv(index,lines,verify)
      write(root,name,{revision,index,stamp,families,stats,total,threePlus},verify)
      console.log(JSON.stringify({index,stats,total,threePlus}))
    }
  }finally{done()}
}
if(import.meta.main)await compare(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
