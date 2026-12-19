import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,save,home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime,release,game,audit,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {adapter,inspect} from './mistvale-rl-zone-choice.mjs'
import {predictor} from './mistvale-rl-zone-net.mjs'

const eq=assert.deepEqual
export const folder=join(home,'../rl/zone-0e9e4fc8c4a59e9a12/60')
export function run(verify=false){
  const plan=get(folder,'plan'),model=get(folder,'full'),predict=predictor(model)
  const seen=new Set(plan.terrain)
  eq([plan.split,plan.train,seen.size,plan.model],['search',60,60,
    createHash('sha256').update(readFileSync(join(folder,'full.json'))).digest('hex')])
  const versionId=version(['mistvale-rl-zone-arena.mjs','mistvale-rl-zone-choice.mjs','mistvale-rl-zone-net.mjs',
    'mistvale-rl-zone.mjs','mistvale-evolution-inlet-ladder-arena-game.mjs','mistvale-evolution-inlet-selfplay-replay.mjs',
    'mistvale-evolution-contact-field.mjs','mistvale-evolution-detach-lanes.mjs'])
  const spec={split:'search',release,versionId,engine:environment(),first:60,end:72,model:digest(model),
    rule:'First qualifying landing by each seat, preserve all originally attackable targets. Frozen before play.'}
  const out=join(folder,'arena-'+digest(spec).slice(0,18))
  console.log(out)
  const rt=runtime(),unlock=lock(out)
  try{
    save(out,'plan',spec,verify)
    const rows=[]
    for(let j=spec.first;j<spec.end;j++){
      const src=source(j),m=src.m,{data}=control(src)
      const path=join(out,String(j))
      assert.ok(!seen.has(m.terrain))
      seen.add(m.terrain)
      const choices=m.seats.map(()=>null)
      replay(rt.M,rt.mask,m,data,(k,r,a)=>!choices[k]&&a.kind==='move'&&r>=3,(v,a,i,k)=>{
        const choice=inspect(rt.M,v,a,predict)
        if(choice)choices[k]={i,choice}
      })
      save(path,'routes',{stamp:src.stamp,control:data.hash,choices},verify)
      for(const k of m.seats){
        if(existsSync(join(out,'STOP')))return
        const edit=choices[k]
        let d=data
        if(edit){
          const key='seat-'+k,file=join(path,key+'.json')
          const played=existsSync(file)
          assert.ok(played||!verify)
          const one=played?get(path,key):game(rt,m,k,adapter,model)
          audit(rt,m,one,k)
          d=one.data
          eq(divergence(data,d,k),edit.i)
          eq(d.trace[edit.i][2],edit.choice.a)
          eq(one.orders[k].filter(e=>e.stage==='command/zone').map(e=>e.choice),[edit.choice])
          save(path,key,one,verify)
        }
        const row={j,k,changed:!!edit,win:d.result.winner===k,base:data.result.winner===k,
          timeout:d.result.reason==='timeout',priorTimeout:data.result.reason==='timeout',
          losses:d.result.losses[k],before:data.result.losses[k],rounds:d.result.rounds,priorRounds:data.result.rounds,hash:d.hash}
        rows.push(row)
        save(path,'outcome-'+k,row,verify)
      }
      const sum=f=>rows.reduce((s,t)=>s+Number(f(t)),0)
      const total={n:rows.length,base:sum(r=>r.base),wins:sum(r=>r.win),saved:sum(r=>!r.base&&r.win),
        dropped:sum(r=>r.base&&!r.win),changes:sum(r=>r.changed),timeout:sum(r=>r.timeout),before:sum(r=>r.priorTimeout)}
      save(out,'through-'+(j+1),{total,rows},verify)
      console.log(j,JSON.stringify(total))
      if(j+1===spec.end)save(out,'summary',{total,rows},verify)
    }
  }finally{rt.close();unlock()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
