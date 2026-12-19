// Offline audit of completed training games. Reissue the exact orders,
// matching recruits to spawned IDs. No result is passed back to a player.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {file,run} from './mistvale-evolution-lineup-games.mjs'
import {truncated} from './mistvale-evolution-lineup-prefix.mjs'
import {screen} from './mistvale-evolution-lineup-portfolio.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-lineup-portfolio.mjs',
  'mistvale-evolution-lineup-games.mjs','mistvale-evolution-lineup-prefix.mjs'])
export function audit(M,job,data){
  const {seat,config}=job.proof.row
  const result=check(job,data),game=open(config)
  const units=new Map(),purchases=[],interventions=new Map(data.events.map(t=>[t.offset,t]))
  try{
    game.s.rng=game.s.rng>>>0
    assert.equal(game.s.rng,data.combat)
    assert.equal(digest(M.mapOf(game.view()).tiles),data.terrain)
    for(const [i,[k,r,a]] of data.trace.entries()){
      assert.equal(k,game.side)
      assert.equal(r,game.s.round)
      const s=game.s,e=interventions.get(i)
      const spawn=e&&['hireHero','recruit'].includes(a.kind)
      const before=spawn?new Set(s.units.map(u=>u.id)):null
      const buying=k===seat&&r<=5&&['recruit','hireHero'].includes(a.kind)
      const gold=buying?s.gold[0]:null
      if(e){
        assert.equal(e.gold,s.gold[0])
        assert.deepEqual(e.action,a)
      }
      const own=units.get(a.id)
      if(k===seat&&own){
        if(a.kind==='move')own.moves.push(i)
        if(a.kind==='attack')own.attacks.push(i)
        if(a.kind==='skill')own.skills.push(i)
      }
      if(k!==seat&&a.kind==='attack'){
        const actor=s.units.find(u=>u.id===a.id),defender=s.units.find(u=>u.id===a.target)
        units.get(a.target)?.targeted.push(i)
        const w=M.stats(actor).attacks[a.attack??0]
        if(w&&!w.magic)for(const u of s.units)if(units.has(u.id)&&screen(M,u)&&M.canScreen(actor,defender,u))
          units.get(u.id).screens.push(i)
      }
      const events=game.act(a)
      for(const hit of events??[])if(hit.kind==='strike'){
        const source=units.get(hit.id),victim=units.get(hit.target)
        if(source){
          if(k===seat)source.dealt+=hit.damage
          else source.returned+=hit.damage
        }
        if(victim)victim.taken+=hit.damage
      }
      if(buying)purchases.push({i,r,type:a.hero??a.type,forced:!!e,gold,after:s.gold[0]})
      if(spawn){
        const [u,...rest]=s.units.filter(t=>!before.has(t.id)&&!t.side)
        assert.ok(u&&!rest.length)
        assert.equal(a.hero??a.type,a.hero?u.hero.id:u.type)
        assert.equal(s.gold[0],e.reserve)
        units.set(u.id,{id:u.id,type:u.type,hero:a.hero??null,i,r,role:e.role,form:M.formation(u),
          moves:[],attacks:[],skills:[],targeted:[],screens:[],dealt:0,returned:0,taken:0})
      }
    }
    // Remnant turn counts are a driver statistic, not an engine order.
    const {remnantTurns,...actual}=game.result()
    const {remnantTurns:ignored,...expected}=data.result
    assert.deepEqual(actual,expected)
    return {result,outAt:data.result.outAt[seat],purchases,units:[...units.values()]}
  }finally{game.dispose()}
}

export async function proof({verify=false}={}){
  const parent=await run({verify:true}),short=await truncated({verify:true},parent)
  const M=runtime()
  const plan={revision,source:parent.key,prefix:short.key}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/lineup-proof',key)
  const rows=[]
  for(const id of parent.summary.recovered){
    const job=parent.jobs.find(t=>t.id===id)
    rows.push({id,mode:'base',...audit(M,job,{...job.base,events:[]})})
    for(const db of [parent,short])for(const row of db.rows.filter(t=>t.id===id)){
      const {data,link}=packed(file(db.dir,row))
      assert.equal(row.link,link)
      rows.push({id,mode:row.mode,link,...audit(M,job,data)})
    }
  }
  const summary={key,hash:digest(rows),count:rows.length}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  assert.deepEqual(read(join(dir,'summary.json')),summary)
  console.log(JSON.stringify({dir,summary}))
  return {rows,key,dir}
}
if(import.meta.main)await proof(parseArgs({options:{verify:{type:'boolean'}}}).values)
