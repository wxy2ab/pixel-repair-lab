// Reconstruct both earlier observations from the same unmodified game.
// Cross-check every stored Ferry feature, label, board and prefix.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as panel} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {root as extension} from './mistvale-evolution-inlet-ferry-extension.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
import {actions} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {field} from './mistvale-evolution-inlet-lance-sentry-field.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-sentry-panel.mjs')].sort())
export const root=join(home,'lance-sentry-panel',revision)
export function observe({M,mask},m,base,last=6){
  const g=open(m.config),out=m.seats.map(()=>({}))
  try{
    eq([g.s.rng=g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),base.repairs],[base.combat,m.terrain,[]])
    for(const [off,[seat,r,a]] of base.trace.entries()){
      if(r>last)break
      eq([g.side,g.s.round],[seat,r])
      if((r===4||r===6)&&!out[seat][r]){
        const v=g.view()
        v.config.seed=0
        const f=mask.wrap(s=>({next:()=>field(M,s)}))(v).next(v)
        if(f){
          eq([f.race,f.round,f.players],[m.config.races[seat],r,m.players])
          out[seat][r]={off,f,prefix:digest(base.trace.slice(0,off))}
        }
        if(r===last&&out.every(t=>t[last]))break
      }
      assert.ok(g.act(a))
    }
    return out
  }finally{g.dispose()}
}
export function labels(){
  const p=get(panel,'plan'),end=get(panel,'summary'),rows=get(panel,'rows')
  const e=get(extension,'plan'),ext=get(extension,'summary')
  eq([p.split,p.engine,p.opponent,digest(p),digest(rows),rows.length,e.key,digest(e)],
    ['search',environment(),opponent,end.key,end.rows,168,end.key,ext.key])
  validate(p.maps,'search')
  const boards=p.maps.map((m,j)=>{
    const extra=get(extension,'map-'+j),old=get(panel,'map-'+j),pair=rows.slice(j*2,j*2+2)
    eq([m.players,m.config.victory,old.rows,old.key,old.i,old.j,extra.key,extra.j,extra.i,digest(extra)],
      [2,'leaders',digest(pair),end.key,m.i,j,ext.key,j,m.i,ext.all[j]])
    return {m,pair:pair.map((r,k)=>{
      const q=extra.rows[k]
      eq([r.i,r.terrain,r.seat,q.i,q.seat,q.link],[m.i,m.terrain,k,m.i,k,r.link])
      const trials={...r.trials,...q.trials}
      eq(Object.keys(trials),actions.map(t=>t.name))
      return {...r,trials}
    })}
  })
  return {boards,source:digest([end,ext])}
}
export function capture(mode,n=84){
  assert.ok(['run','verify'].includes(mode)&&Number.isInteger(n)&&n>0&&n<=84)
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const {boards,source}=labels()
    const plan={revision,split:'search',source,limit:84,rounds:[4,6],opponent}
    save(root,'plan',plan,verify);console.log(root)
    rt=runtime()
    let chain=digest(plan)
    for(const [j,{m,pair}] of boards.slice(0,n).entries()){
      if(!verify&&existsSync(join(root,'STOP')))return
      const {base,map}=context(m.i,0)
      eq(map,m)
      const views=observe(rt,m,base)
      for(const [k,v] of views.entries()){
        const row=pair[k]
        eq(terminal(base,k),row.b)
        for(const r of plan.rounds){
          const {off,f}=v[r]
          eq(off,row.offset[r])
          for(const a of Object.keys(row.x[r]))eq(f[a],row.x[r][a])
        }
      }
      const item={chain,j,i:m.i,terrain:m.terrain,source:digest(pair),views}
      save(root,'closed-'+j,item,verify)
      chain=digest(item)
      if((j+1)%12===0)console.log(j+1,chain)
    }
    if(n===84)save(root,'summary',{n,chain},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  capture(process.argv[2]?.slice(2),+(process.argv[3]??84))
}
