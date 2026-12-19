// Descriptive paired analysis only. Neither training nor the match runner
// imports this file. A trial is an opportunity, not necessarily a new move.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup,compare} from './mistvale-evolution-inlet-ray-match.mjs'
import {indices} from './mistvale-evolution-inlet-ray-bank.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'

export const pairs={
  'eliminate/limited/2':['caravan','foundry'],'eliminate/limited/4':['caravan','foundry'],
  'eliminate/open/4':['raid','needle'],'leaders/open/3':['selector','prior'],'leaders/open/4':['selector','prior']
}
export function splitAt(a,b,seat){
  let j=0
  while(j<a.length&&j<b.length&&isDeepStrictEqual(a[j],b[j]))j++
  if(j===a.length&&j===b.length)return null
  assert.ok(a[j]&&b[j],'Identical prefix terminated early')
  assert.deepEqual([a[j][0],b[j][0],a[j][1]],[seat,seat,b[j][1]])
  return {common:j,round:a[j][1],left:a[j][2],right:b[j][2]}
}
function observe(run,t){
  const {dir,key,config}=run
  const {i,seat,index,group,results,orders}=t
  const map=config.maps.find(m=>m.i===i)
  const [left,right]=pairs[group]
  const [a,b]=[left,right].map(arm=>{
    const {one,link}=verified(dir,key,map,seat,arm)
    assert.deepEqual([link,terminal(one.data,seat),one.orders[seat].length,one.data.combat],
      [t.links[arm],results[arm],orders[arm],t.combat])
    return one.data.trace
  })
  const fork=splitAt(a,b,seat)
  assert.equal(Boolean(fork),results[left].hash!==results[right].hash)
  return {i,seat,index,group,left,right,fork,orders,base:results.base,a:results[left],b:results[right]}
}
export function describe(rows){
  const count=f=>rows.filter(f).length
  const win=k=>count(t=>t[k].win)
  const stats=k=>({wins:win(k),timeouts:count(t=>t[k].timeout),gained:count(t=>t[k].win&&!t.base.win),
    lost:count(t=>!t[k].win&&t.base.win),issued:count(t=>t.orders[t[k==='a'?'left':'right']]>0)})
  return {seats:rows.length,base:win('base'),changed:count(t=>t.fork),a:stats('a'),b:stats('b'),
    both:count(t=>t.a.win&&t.b.win),onlyA:count(t=>t.a.win&&!t.b.win),onlyB:count(t=>!t.a.win&&t.b.win),
    neither:count(t=>!t.a.win&&!t.b.win),fasterA:count(t=>t.a.win&&t.b.win&&t.a.rounds<t.b.rounds),
    fewerLossesA:count(t=>t.a.win&&t.b.win&&t.a.losses<t.b.losses)}
}
export function summary(rows){
  const groups={}
  for(const [g,ts] of Map.groupBy(rows,t=>t.group)){
    const batches=[...Map.groupBy(ts,t=>t.index)].map(([index,rs])=>({index,...describe(rs)}))
    const more=batches.filter(r=>r.onlyA>r.onlyB).length,less=batches.filter(r=>r.onlyA<r.onlyB).length
    groups[g]={arms:pairs[g],...describe(ts),more,less,tied:batches.length-more-less,batches}
  }
  return groups
}
function active(dir){
  const file=join(dir,'trainer.pid')
  try{
    const pid=Number(readFileSync(file,'utf8'))
    assert.ok(Number.isSafeInteger(pid)&&pid>0)
    process.kill(pid,0)
    return true
  }catch(e){if(['ENOENT','ESRCH'].includes(e.code))return false;throw e}
}
export async function collect(mode){
  assert.ok(['once','verify','follow'].includes(mode))
  const verify=mode==='verify',run=setup(),{key,config,dir}=run
  const revision=version(['mistvale-evolution-inlet-ray-contrast.mjs'])
  const out=join(dir,'contrast',revision)
  const release=verify?()=>{}:lock(out)
  try{
    const all=[],inputs=[]
    for(const index of indices){
      const name='batch-'+index,file=join(dir,name+'.json')
      while(!existsSync(file)&&mode==='follow'&&active(dir))await wait(20000)
      if(!existsSync(file))break
      const saved=get(dir,name),maps=config.maps.filter(m=>m.index===index)
      assert.deepEqual([saved.key,saved.index],[key,index])
      assert.deepEqual(compare(saved.rows,maps),saved.summary)
      const rows=saved.rows.filter(t=>pairs[t.group]).map(t=>observe(run,t))
      assert.equal(rows.length,46)
      inputs.push(saved.summary.hash)
      all.push(...rows)
      write(out,name,rows,verify)
      const groups=summary(all)
      const csv=[['group','A','B','batches','A_wins_more_batches','B_wins_more_batches','tied_batches',
        'seats','different','base','A_wins','B_wins','A_timeout','B_timeout','both_win','A_only','B_only','neither']]
      for(const [g,t] of Object.entries(groups))csv.push([g,...pairs[g],t.batches.length,t.more,t.less,t.tied,t.seats,
        t.changed,t.base,t.a.wins,t.b.wins,t.a.timeouts,t.b.timeouts,t.both,t.onlyA,t.onlyB,t.neither])
      const stamp=table(out,'through-'+index,csv,verify)
      write(out,'through-'+index,{key,revision,index,inputs,stamp,groups},verify)
      console.log(JSON.stringify({revision,index,compared:all.length,changed:all.filter(t=>t.fork).length}))
    }
    assert.ok(all.length||mode==='follow','No closed batches to verify')
  }finally{release()}
}
if(import.meta.main)await collect(process.argv[2]?.replace(/^--/,'')??'once')
