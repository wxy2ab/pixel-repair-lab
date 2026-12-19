// Fixed transfer cohort. Never reload the current moving end of pending-wave.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {loadBase} from './mistvale-evolution-inlet-pending-source.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {team} from './mistvale-evolution-inlet-ground-intercept-team.mjs'
import {hold} from './mistvale-evolution-inlet-ground-hold.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ground-intercept-transfer.mjs')])
const wave=join(home,'pending-wave','0041cb4ab9422852864b5182af6068d831b709a56262e7a3e39f3f8e4ed1ce18')
const source='0be1205368e161099c1eb2bc24a58e0621358df0b5265d839f715a42aeaa5773'
const seal='b28871d57f1c27e05a63464220acf89edf98b49ebc3a6cc06b2ca23ceb1b25ab'
export const root=join(home,'..','inlet-ground-intercept-transfer',revision)
export const openings=[{until:2,radius:0},{until:3,radius:3,hire:'defend'}]
export function cohort(jobs){
  return jobs.filter(({i,group,problem,map,hashes})=>i!==432537&&group==='leaders/limited/2'&&
    problem==='early'&&map.config.size===3&&map.config.mode==='war'&&new Set(hashes).size>=5)
}
export function freeze(verify){
  const spec=get(wave,'plan')
  assert.deepEqual([digest(spec),spec.split,spec.engine,spec.opponent],[source,'search',environment(),opponent])
  const jobs=cohort(spec.jobs)
  assert.deepEqual(jobs.map(t=>t.i),[432009,7599,7875,432006])
  let chain=source
  const prior=new Map()
  for(let n=1;n<=17;n++){
    const p=get(wave,'visit-'+n)
    assert.deepEqual([p.chain,p.n],[chain,n])
    chain=digest(p)
    prior.set(n,p)
  }
  assert.equal(chain,seal)
  const selected=jobs.map(job=>{
    const {map,i,seat,rank,hashes,base}=job,p=prior.get(rank)
    const known=new Set(hashes),ref=loadBase(job)
    assert.ok(known.has(base.y.hash)&&!base.y.win)
    for(const t of p?.row.trials??[]){
      const dir=join(wave,'job-'+rank),ticket=get(dir,'plan')
      const {link,one}=verified(dir,p.key,map,seat,t.arm)
      assert.deepEqual([digest(ticket),ticket.job,link,terminal(one.data,seat),t.y.win],
        [p.key,digest(job),t.link,t.y,false])
      known.add(t.y.hash)
    }
    return {i,seat,rank,map,combat:ref.one.data.combat,hashes:[...known],base}
  })
  const plan={revision,source,seal,split:'search',engine:spec.engine,opponent,selected,openings,
    controls:'Replay matching hold only when the team controller issues a charge.'}
  save(root,'plan',plan,verify)
  console.log(root,digest(plan))
  return {plan,jobs}
}
export function run(mode){
  const verify=mode==='--verify',controls=mode==='--controls'
  const {plan,jobs}=freeze(mode!=='--freeze')
  if(mode==='--freeze')return
  assert.ok(verify||controls||mode==='--run')
  const key=digest(plan),rows=[],pairs=[]
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    for(const [j,{i,seat,map,combat,hashes}] of plan.selected.entries()){
      const ref=loadBase(jobs[j]),seen=new Set(hashes),dir=join(root,''+i)
      function execute(k,q,control){
        const arm=(control?'hold-':'team-')+k
        const driver=(control?hold:team)(q)
        const play=(check,again)=>runOne(M,mask,map,seat,arm,dir,key,driver,check,again)
        const check=verify||controls&&!control
        const {one,link}=play(check,false),d=one.data,y=terminal(d,seat)
        assert.deepEqual([d.combat,d.repairs],[combat,[]])
        for(const a of one.orders[seat])assert.deepEqual(d.trace[a.offset],[seat,a.round,a.action])
        const signal=one.orders[seat].find(a=>a.stage==='command/intercept')??null
        const hits=d.trace.filter(([s,,a])=>s===seat&&a.kind==='attack'&&a.target===signal?.target)
        const diff=difference(d.trace,ref.one.data.trace)
        if(diff)assert.equal(diff.now[0],seat)
        const novel=!seen.has(y.hash)
        if(y.win&&(!check||verify))assert.equal(play(true,true).link,link)
        const row={i,seat,k,q,arm,link,y,signal,hits,diff,novel}
        save(dir,arm,row,check)
        console.log(i,seat,arm,y.win,y.rounds,y.losses,signal?.round??'-',hits.length,novel)
        return {row,trace:d.trace}
      }
      const batch=openings.map((q,k)=>{
        const a=execute(k,q,false)
        rows.push(a.row)
        seen.add(a.row.y.hash)
        return a
      })
      if(controls||verify)for(const {row:t,trace} of batch){
        if(!t.signal)continue
        const b=execute(t.k,t.q,true)
        const changed=difference(trace,b.trace)
        if(changed)assert.ok(changed.offset>=t.signal.offset)
        pairs.push({team:t.arm,control:b.row,changed})
      }
    }
    save(root,'summary',{key,rows},controls||verify)
    if(controls||verify)save(root,'pairs',{key,rows:digest(rows),pairs},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)run(process.argv[2])
