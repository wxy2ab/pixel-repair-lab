// Paired Monte Carlo policy trials. Run all options on each training board,
// keeping the complete outcomes including failures, not just the best line.
import {M,dir} from './mistvale-v10-lessons.mjs'
import {wide10} from './mistvale-v10-drills.mjs'
import {Worker,isMainThread,parentPort} from 'node:worker_threads'
import {once} from 'node:events'
import {createHash} from 'node:crypto'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const span=(start,n)=>Array.from({length:n},(_,i)=>start+i)
const sets={
  contact:{indices:[12052,12066,...span(14500,24)],options:[8,9]},
  coast:{indices:span(14500,24),options:[1,3,4,5]},
  highland:{indices:span(14524,24),options:[0,1,4,6]},
  sentry:{indices:[...span(12000,36),...span(12072,36),...span(13000,36)],options:[0]},
  supply:{indices:[...span(12036,36),...span(14000,24)],options:[3,4,5,6]},
  capped:{indices:[...span(12036,36),...span(14000,24)],options:[0,1,2]},
}
function trial(i,k){
  const {s,meta}=wide10(i),x=M.v10Context(s)
  const opening=createHash('sha256').update(JSON.stringify(s)).digest('hex')
  const ids=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
  let losses=0,first=0
  const log=[],exposure=[]
  let waiting=new Map()
  while(s.phase==='playing'){
    const round=s.round,side=s.side,next=side?null:M.v10Guide(s,k).next
    let n=0,trade=0,town=0
    do{
      const a=side?M.ai(s):next(s)
      if(!x[0]&&!k&&!side&&a?.kind==='end'){
        const c=M.v7Context(M.v4Visible(s))
        waiting=new Map(c.line.map(u=>{
          const row=[...M.v10RiskFactors(c,u),0]
          exposure.push(row)
          return [u.id,row]
        }))
      }
      const events=a&&M.act(s,a)
      if(!events||++n>6*s.units.length+150)throw Error('Illegal command '+[i,k,round,n,JSON.stringify(a)])
      if(!side&&a.kind==='economy'){
        ++town
        if(a.op==='buy'||a.op==='sell')++trade
      }
      for(const e of events)if(e.kind==='death'&&ids.delete(e.id)){
        ++losses
        first||=round
        const row=side&&waiting.get(e.id)
        if(row)row[row.length-1]=1
      }
      for(const u of s.units)if(!u.side)ids.add(u.id)
    }while(s.phase==='playing'&&s.round===round&&side===s.side)
    assert.ok(M.valid(s))
    if(!side){
      assert.ok((!x[0]||town<=x[0])&&(!x[1]||trade<=x[1]))
      log.push([town,trade,losses])
    }
  }
  const u=s.units.find(u=>!u.side&&u.type==='leader'),won=s.phase==='won'
  const hp=u?.hp??0,max=u?M.stats(u).hp:0,rounds=s.round
  const decisive=won&&rounds*5<=meta.limit*2&&losses<=1&&max>0&&4*hp>=max*3
  return {i,k,x,opening,won,decisive,reason:s.reason,limit:meta.limit,rounds,hp,max,losses,first,log,...(exposure.length?{exposure}:{})}
}
if(isMainThread){
  const [name,count,mode]=process.argv.slice(2),spec=sets[name]
  assert.ok(spec&&Number.isInteger(+count)&&+count>0&&['--write','--verify'].includes(mode))
  const jobs=spec.indices.flatMap(i=>spec.options.map(k=>[i,k])),rows=[]
  await Promise.all(Array.from({length:+count},async()=>{
    const w=new Worker(new URL(import.meta.url)),send=()=>w.postMessage(jobs.shift()??null)
    w.on('message',r=>{rows.push(r);console.log(r.i,r.k,r.rounds,r.losses,r.won?r.decisive?'decisive':'won':r.reason);send()})
    send()
    assert.equal((await once(w,'exit'))[0],0)
  }))
  rows.sort((a,b)=>a.i-b.i||a.k-b.k)
  assert.equal(rows.length,spec.indices.length*spec.options.length)
  const path=new URL(name+'.jsonl',dir)
  const text=rows.map(x=>JSON.stringify(x)+'\n').join('')
  if(mode==='--write'){
    mkdirSync(dir,{recursive:true})
    writeFileSync(path,text)
  }else assert.equal(readFileSync(path,'utf8').replaceAll('\r\n','\n'),text)
  for(const k of spec.options){
    const group=rows.filter(r=>r.k===k)
    console.log(M.v10Names[k],group.length,group.filter(r=>r.won).length,group.filter(r=>r.decisive).length,group.reduce((n,x)=>n+x.losses,0))
  }
}else parentPort.on('message',job=>{
  if(!job)return parentPort.close()
  parentPort.postMessage(trial(...job))
})
