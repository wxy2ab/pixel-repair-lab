// Post-hoc multiplayer survival diagnostic. Registered before map 205-210
// transfer finished. All completed seats, including non-interventions.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {root as trial,schedule} from './mistvale-evolution-inlet-crown-trial.mjs'
import {proposal} from './mistvale-evolution-inlet-crown-command.mjs'
import {reserveLeader,protect} from './mistvale-evolution-inlet-crown-survival.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'

const revision=version([...sources('mistvale-evolution-inlet-crown-safety.mjs')])
export const root=join(home,'crown-safety',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
export function checkAt(M,mask,m,ref,t){
  const {offset,mark,round}=t.rush.launch
  const game=open(m.config)
  try{
    const {data}=ref.one
    for(let i=0;i<offset;i++)assert.ok(game.act(data.trace[i][2]))
    eq([game.side,game.s.round,data.trace[offset]],[t.seat,round,[t.seat,round,mark.prior]])
    const v=game.view()
    v.config.seed=0
    return mask.wrap(s=>({next(){
      eq(proposal(M,s,mark.prior,true,'rush'),mark)
      return reserveLeader(M,s,mark)
    }}))(v).next(v)
  }finally{game.dispose()}
}
export function stats(rows){
  const all={seats:rows.length,interventions:rows.filter(t=>t.risk).length,held:rows.filter(t=>t.risk?.hold).length}
  for(const key of ['base','rush','protected']){
    const sum=f=>rows.filter(t=>f(t[key],t.base)).length
    all[key]={wins:sum(y=>y.win),saved:sum((y,b)=>y.win&&!b.win),lost:sum((y,b)=>b.win&&!y.win),polished:sum((y,b)=>b.win&&strict(b,y))}
  }
  return all
}
export async function run(mode){
  const verify=mode==='verify'
  assert.ok(verify||mode==='run'||mode==='follow')
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const {jobs,plan:base}=schedule(),key=digest(base)
    eq(key,digest(get(trial,'plan')))
    const ids=jobs.flatMap(({map,panel},j)=>map.players>2&&panel==='transfer'?[j]:[])
    eq(ids.length,72)
    const spec={revision,split:'search',source:key,ids,exploratory:true,
      protocol:'Do not count the diagnostic failure as a prospective test. Summarize the other maps separately. Decision after seeing the same V13.12 proposal.'}
    const plan=digest(spec),rows=[],proof=new Set()
    save(root,'plan',spec,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=plan
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(const j of ids){
      const name='map-'+(j+1),{map,group,j:index}=jobs[j],d=join(trial,String(map.i))
      if(stop())return
      while(!has(trial,name)){
        if(mode==='run'||stop())return
        assert.ok(!verify&&alive(trial),'Check crown trial')
        await wait(15000)
      }
      const stamp=get(trial,name),seats=map.seats.map(k=>get(d,'seat-'+k)),ref=artifact(group,index,'base')
      eq([stamp.i,stamp.key,stamp.rows],[map.i,key,digest(seats)])
      const out=[]
      for(const t of seats){
        eq(t.source,ref.link)
        const {seat,i,base,rush}=t
        const risk=rush.launch?checkAt(M,mask,map,ref,t):null
        const selected=risk&&!risk.hold?rush.y:base
        const row={i,seat,risk,base,rush:rush.y,protected:selected}
        if(risk){
          const tag=map.players+'/'+risk.hold
          if(!proof.has(tag)||i===7397&&seat===2){
            proof.add(tag)
            const alt=verified(d,key,map,seat,'rush')
            eq([alt.link,alt.one.data.hash],[rush.link,rush.y.hash])
            const expected=risk.hold?ref:alt
            const actual=runOne(M,mask,map,seat,'protected',root,plan,protect,verify||has(root,name),verify)
            eq([actual.one.data.trace,actual.one.data.result],[expected.one.data.trace,expected.one.data.result])
            eq(actual.one.observations[0].value.review,risk)
            row.proof=actual.link
          }
          console.log(JSON.stringify({i,seat,hp:risk.hp,p:Math.round(risk.pressure),hold:risk.hold,same:base.win===rush.y.win}))
        }else eq(rush.y,base)
        out.push(row)
      }
      const record={chain,source:digest(stamp),rows:digest(out)}
      save(root,'rows-'+(j+1),out,verify)
      save(root,name,record,verify)
      chain=digest(record)
      rows.push(...out)
    }
    eq(rows.length,252)
    save(root,'rows',rows,verify)
    save(root,'summary',{chain,rows:digest(rows),all:stats(rows),other:stats(rows.filter(t=>t.i!==7397))},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,'')??'run')
