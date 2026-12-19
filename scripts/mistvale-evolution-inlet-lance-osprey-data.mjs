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
import {frame,measure,sketch} from './mistvale-evolution-inlet-lance-osprey-field.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-data.mjs')].sort())
export const root=join(home,'lance-osprey-data',revision)
export const plan={revision,split:'search',release,limit,heads:['attacked','lost','lost3'],
  rule:'All chief-bearing end commands. Frozen all-Shoal. Earlier public view only. Opponent action and disappearance labels end at next own activation or 3 cycles.'}
export const sealed=j=>existsSync(join(root,'closed-'+j+'.json'))
export function labels(n,t,attacks,deaths){
  const gone=deaths.get(t.id)??Infinity
  if(gone<t.tick)throw Error('Chief already lost')
  return [+!!attacks.get(t.id)?.some(q=>q>t.tick&&q<t.tick+n),+(gone<t.tick+n),+(gone<t.tick+3*n)]
}
export function extract(rt,m,data){
  const {M,mask}=rt,g=open(m.config),n=m.players
  const rows=[],attacks=new Map(),deaths=new Map()
  try{
    g.s.rng=g.s.rng>>>0
    eq([g.s.rng,digest(M.mapOf(g.view()).tiles),data.repairs,data.terrain],[data.combat,m.terrain,[],m.terrain])
    let last=-1,orphan=false
    for(const [i,[k,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round,g.s.phase],[k,r,'playing'])
      const tick=r*n+k
      if(tick!==last){last=tick;orphan=false}
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0)){
        g.remnantTurns[k]++;orphan=true
      }
      if(!orphan&&a.kind==='end'){
        const v=g.view()
        v.config.seed=0
        mask.wrap(()=>({next(live){
          const f=frame(M,live)
          if(!f)return
          const a=sketch(f),q=measure(f,f.s,a)
          rows.push({i,k,r,tick,id:f.lord.id,x:q.x,free:+(!f.lord.acted&&f.lord.mp>0)})
        }}))(v).next(v)
      }
      if(a.kind==='attack'){
        if(!attacks.has(a.target))attacks.set(a.target,[])
        attacks.get(a.target).push(tick)
      }
      const before=g.s.units.filter(u=>u.type==='leader').map(u=>u.id)
      assert.ok(g.act(a))
      for(const id of before)if(!g.s.units.some(u=>u.id===id&&u.hp>0))deaths.set(id,tick)
    }
    eq(g.result(),data.result)
    return rows.map(t=>({...t,y:labels(n,t,attacks,deaths)}))
  }finally{g.dispose()}
}
export function load(j,chain){
  const t=get(root,'closed-'+j),rows=get(root,'ends-'+j)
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
      const positives=plan.heads.map((_,i)=>rows.filter(t=>t.y[i]).length)
      const closed={j,chain,stamp:src.stamp,terrain:m.terrain,trace:ref.data.hash,rows:digest(rows),size:rows.length,positives}
      save(root,'ends-'+j,rows,verify);save(root,'closed-'+j,closed,verify)
      chain=digest(closed);size+=rows.length
      if(j<6||(j+1)%12===0||j+1===n)console.log(j+1,size,positives.join(','))
    }
    if(n===limit)save(root,'summary',{chain,size},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2),Number(process.argv[3]??limit))
