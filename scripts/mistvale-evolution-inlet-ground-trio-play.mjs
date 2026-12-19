import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {opponent,runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {read} from './mistvale-evolution-inlet-ground-recheck-play.mjs'
import {menu,controller} from './mistvale-evolution-inlet-ground-trio-policy.mjs'

const eq=assert.deepEqual
export const parent='384b81c5d4aa11e2df78b530fbe970c52fef4a18413336730c88ea16891149c1'
const src=join(home,'../inlet-ground-recheck/index',parent)
export const root=join(home,'../inlet-ground-trio')
export function cohort(){
  const p=get(src,'plan'),records=get(src,'records')
  eq([digest(p),digest(records),p.split,p.cut.playFinal,p.cut.rescueFinal],[parent,p.records,'search',true,true])
  const rows=[432580,432604].map(i=>records.find(t=>t.i===i))
  validate(rows.map(r=>r.map),'search')
  eq(rows.map(r=>r.seat),[2,1])
  for(const r of rows){
    eq([r.map.players,r.map.config.victory,r.frontier],[3,'eliminate',[]])
    assert.ok(!r.traces.some(t=>t.win))
  }
  return rows
}
export function execute({script='play',title='reserve',offers=menu,drive=controller},flags=process.argv.slice(2)){
  const [mode,number]=flags,limit=Number(number)
  assert.ok(flags.length===2&&['--run','--verify'].includes(mode)&&Number.isInteger(limit)&&limit>0)
  const verify=mode==='--verify',rows=cohort(),refs=rows.map(r=>read(r,r.attempts[0]))
  const revision=version([...sources('mistvale-evolution-inlet-ground-trio-'+script+'.mjs')])
  const dir=join(root,revision)
  const jobs=rows.map((r,j)=>({map:r.map,seat:r.seat,hashes:r.traces.map(t=>t.hash),base:r.attempts[0].link,
    combat:refs[j].data.combat,menu:offers(!!r.map.config.townLimits?.actions)}))
  const plan={revision,parent,title,split:'search',engine:environment(),opponent,jobs}
  const key=digest(plan)
  assert.ok(jobs.every(t=>t.menu.length===jobs[0].menu.length)&&limit<=jobs.length*jobs[0].menu.length)
  save(dir,'plan',plan,verify)
  console.log('source',dir)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const seen=jobs.map(t=>new Set(t.hashes))
  let chain=key
  try{
    for(let n=1;n<=limit;n++){
      const j=(n-1)%2,k=Math.floor((n-1)/2),job=jobs[j],q=job.menu[k],{map,seat}=job,{i}=map
      const out=join(dir,''+i),arm=title+'-'+k,name='page-'+n
      const sealed=existsSync(join(dir,name+'.json'))
      const play=(check,recompute)=>runOne(M,mask,map,seat,arm,out,key,drive(q),check,recompute)
      const {link,one}=play(verify||sealed,false),{data,orders,observations}=one
      eq(data.combat,job.combat)
      verifyTrace(data)
      for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
      const y=terminal(data,seat),novel=!seen[j].has(y.hash)
      const diff=difference(data.trace,refs[j].data.trace)
      if(diff)assert.ok(diff.now[0]===seat&&diff.now[1]>=q.start)
      if(y.win&&(!sealed||verify))eq(play(true,true).link,link)
      const decisions=observations.filter(t=>t.value.stage==='decision')
      const switched=decisions.find(t=>t.value.decision!=='gather')??null
      const row={chain,n,i,seat,arm,link,q,y,novel,diff,decisions,switched,out:data.result.outAt,
        remnant:data.result.remnantTurns[seat],orders:orders[seat].length,recomputed:y.win}
      save(dir,name,row,verify||sealed)
      chain=digest(row)
      seen[j].add(y.hash)
      console.log(JSON.stringify({n,i,arm,win:y.win,rounds:y.rounds,losses:y.losses,timeout:y.timeout,novel,
        release:switched?.value.x.round,reason:switched?.value.decision,out:row.out,recomputed:y.win}))
    }
    save(dir,'sealed-'+limit,{key,limit,chain,unique:seen.map(t=>t.size)},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)execute({})
