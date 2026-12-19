// Offline labels only. The live module imports merlin-field, never this file.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {release,runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {source,control,has,limit} from './mistvale-evolution-inlet-lance-control.mjs'
import {frame,measure,prior} from './mistvale-evolution-inlet-lance-merlin-field.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-merlin-data.mjs')].sort())
export const root=join(home,'lance-merlin-data',revision)
export const heads=['incoming','fire','fall','lost3','contact3','contact5','ambushed','fire3']
export const plan={revision,split:'search',release,heads,limit,horizon:[1,3,5],through:20,
  rule:'All protected Shoal moves on the surface. Relative calendar cycles. Explicit player attacks, death on removal. No commands or future positions as inputs. Game termination ends risk.'}
export const sealed=j=>existsSync(join(root,'closed-'+j+'.json'))

// Earlier and later physical seats wrap into one calendar window.
// Multiple moves by a unit are separate predictions before each move.
export function labels(t,events,n){
  const soon={in:Infinity,out:Infinity,death:Infinity}
  for(const q of events){
    if(q.offset<=t.offset)continue
    const k=q.tick-t.tick
    if(k>=5*n)break
    if(soon[q.kind]===Infinity)soon[q.kind]=k
  }
  const hit=soon.in<n,fire=soon.out<n,fall=soon.death<n,contact=Math.min(soon.in,soon.out)
  return [+hit,+fire,+fall,+(soon.death<3*n),+(contact<3*n),+(contact<5*n),+(hit&&!fire),+(soon.out<3*n)]
}
export function extract(rt,m,data){
  const {M,mask}=rt,g=open(m.config),n=m.players
  const samples=[],events=new Map(),history=new Map()
  const mark=(id,kind,offset,tick)=>{
    if(!events.has(id))events.set(id,[])
    events.get(id).push({kind,offset,tick})
  }
  try{
    g.s.rng=g.s.rng>>>0
    eq([g.s.rng,digest(M.mapOf(g.view()).tiles),data.terrain,data.repairs],[data.combat,m.terrain,m.terrain,[]])
    let orphan=false,last
    for(const [offset,[k,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round,g.s.phase],[k,r,'playing'])
      const tick=n*r+k,start=tick!==last
      if(start){last=tick;orphan=false}
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0)){
        g.remnantTurns[k]++;orphan=true
      }
      if(r<=plan.through&&!orphan&&(start||a.kind==='move')){
        const view=g.view()
        view.config.seed=0
        mask.wrap(()=>({next(v){
          if(start){
            const old=history.get(k)
            history.set(k,{r,old:old?.r===r-1?old.now:new Map(),now:prior(M,v)})
          }
          if(a.kind!=='move'||a.z)return
          const b=frame(M,v,history.get(k)?.old),unit=b?.us.find(t=>t.u.id===a.id)
          if(!unit)return
          const q=measure(b,unit,a)
          if(q)samples.push({offset,tick,id:a.id,x:q.x,rule:+(q.one>0),near:+(q.immediate>0)})
        }}))(view).next(view)
      }
      // Truth is collected only after the public observation. It is never
      // passed to frame() or measure(), including for an unseen attacker.
      if(r<=plan.through+5&&a.kind==='attack'&&a.target>0&&a.id>0){
        mark(a.id,'out',offset,tick);mark(a.target,'in',offset,tick)
      }
      const before=r<=plan.through+5?g.s.units.slice():[]
      assert.ok(g.act(a))
      if(before.length){
        const alive=new Set(g.s.units.filter(u=>u.hp>0).map(u=>u.id))
        for(const u of before)if(!alive.has(u.id))mark(u.id,'death',offset,tick)
      }
    }
    eq(g.result(),data.result)
    return samples.map(t=>({offset:t.offset,k:t.tick%n,r:Math.floor(t.tick/n),x:t.x,
      y:labels(t,events.get(t.id)??[],n),rule:t.rule,near:t.near}))
  }finally{g.dispose()}
}
export function load(j,chain){
  const t=get(root,'closed-'+j),rows=get(root,'moves-'+j)
  eq([t.chain,t.j,t.rows,t.size],[chain,j,digest(rows),rows.length])
  return {t,rows,next:digest(t)}
}
export async function run(mode,n){
  const verify=mode==='verify'
  assert.ok(['run','follow','verify'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=limit)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan),size=0
    for(let j=0;j<n;j++){
      if(stop())return
      while(!has(j)){
        if(mode!=='follow'||sealed(j))throw Error('Missing SEARCH control '+j)
        await wait(45000)
        if(stop())return
      }
      const src=source(j),{m}=src,done=sealed(j)
      if(done&&!verify){
        const {t,next}=load(j,chain)
        eq([t.stamp,t.terrain],[src.stamp,m.terrain])
        chain=next;size+=t.size
        continue
      }
      const disk=statfsSync(root)
      assert.ok(disk.bavail*disk.bsize>5*1024**3)
      const ref=control(src)
      rt??=runtime()
      const rows=extract(rt,m,ref.data)
      const positives=heads.map((_,i)=>rows.filter(t=>t.y[i]).length)
      const closed={j,chain,stamp:src.stamp,terrain:m.terrain,trace:ref.data.hash,rows:digest(rows),size:rows.length,positives}
      save(root,'moves-'+j,rows,verify);save(root,'closed-'+j,closed,verify)
      chain=digest(closed);size+=rows.length
      if(j<6||(j+1)%12===0||j+1===n)console.log(j+1,size,positives.join(','))
    }
    if(n===limit)save(root,'summary',{chain,size},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2),Number(process.argv[3]??limit))
