// Compare the next complete trial on a fixed set of still-unsolved boards.
// Conditional comparisons after the first step exclude any earlier win on
// either side. Keep the cumulative coverage in a separate, fixed denominator.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {home} from './mistvale-evolution-relay-games.mjs'
import {compare} from './mistvale-evolution-rank-stats.mjs'
import {best} from './mistvale-evolution-relay-learn.mjs'

const root=join(home,'../branch')
const groups=['45','6','7','8','123']
const json=(dir,name)=>read(join(dir,name+'.json'))

export function paired(series,until){
  const initial=series.length
  const ids=new Set(),steps=[]
  for(const t of series){
    assert.equal(t.id,label(t))
    assert.ok(!ids.has(t.id))
    ids.add(t.id)
    assert.equal(t.branch.length,until)
    assert.equal(t.focus.length,until)
  }
  const coverage={branch:new Set(),focus:new Set()}
  for(let j=0;j<until;j++){
    const paired=[],missing=[]
    for(const {branch,focus,meta,...info} of series){
      const a=branch[j],b=focus[j],{id}=info
      if(!coverage.branch.has(id)&&!coverage.focus.has(id)){
        if(a&&b)paired.push({...info,ranked:[a],random:[b],meta:meta[j]})
        else missing.push(id)
      }
      if(a?.win)coverage.branch.add(id)
      if(b?.win)coverage.focus.add(id)
    }
    const c=coverage.branch,d=coverage.focus
    const groups=key=>Object.fromEntries([...Map.groupBy(paired,t=>t.meta[key])].map(([k,a])=>
      [k,{maps:a.length,wins:a.filter(t=>t.ranked[0].win).length}]))
    steps.push({step:j+1,missing,maps:paired.map(t=>t.id),
      stats:paired.length?compare(paired):null,byFirstRole:groups('role'),byFirstMode:groups('mode'),
      cumulative:{branch:c.size,focus:d.size,both:c.intersection(d).size,
        either:c.union(d).size,branchOnly:[...c.difference(d)],focusOnly:[...d.difference(c)]}})
  }
  return {initial,steps}
}
function cohort(group,until,rank){
  const dir=join(root,group),old=join(home,'focus',group)
  const cfg=json(dir,'config'),start=json(old,'round-5')
  assert.equal(cfg.source.frozen[group],digest(start))
  assert.equal(cfg.source.rank,digest(rank))
  const extra=new Map(rank.rows.filter(t=>t.group===group).map(t=>[t.id,t]))
  const series=new Map()
  for(const [i,t] of cfg.tasks.entries()){
    const id=label(t),history=start.games[i]
    assert.equal(id,history.id)
    if(!start.unresolved.includes(id))continue
    const prior=[...history.history],row=extra.get(id)
    if(row){
      assert.equal(row.origin,t.origin)
      for(const game of [...row.ranked,...row.random,...row.guided])
        if(!prior.some(p=>p.link===game.link))prior.push(game)
    }
    assert.deepEqual(cfg.initial[i],prior.map(t=>t.link))
    if(prior.some(t=>t.win))continue
    const champion=prior[best(prior)]
    series.set(i,{id,stage:t.stage,i:t.i,players:champion.players,rootActions:champion.actions,
      branch:[],focus:[],meta:[]})
  }
  let branch=digest(cfg),focus=digest(start)
  for(let step=1;step<=until;step++){
    const a=json(dir,'round-'+step),p=json(dir,'plan-'+step)
    const b=json(old,'round-'+(5+step)),q=json(old,'plan-'+(5+step))
    assert.equal(a.plan,digest(p))
    assert.equal(a.parent,branch)
    assert.equal(p.parent,branch)
    assert.equal(b.plan,digest(q))
    assert.equal(q.parent,focus)
    branch=digest(a)
    focus=digest(b)
    const checked=json(join(home,'confirmed/focus',group),'round-'+(5+step))
    assert.equal(checked.key,focus)
    for(const [i,t] of series){
      const g=a.results[i],m=p.moves[i]
      assert.equal(b.games[i].id,t.id)
      assert.equal(!!g,!!m)
      if(g){
        assert.equal(g.id,t.id)
        assert.deepEqual(g.program,m.program)
        if(g.accepted){
          const proof=json(join(root,'confirmed'),g.link)
          assert.deepEqual(proof,{i,stage:t.stage,map:t.i,hash:g.hash,link:g.link,
            rounds:g.rounds,losses:g.losses,actions:g.actions})
        }
      }
      const matches=b.games[i].history.filter(x=>x.generation===step+5)
      assert.equal(matches.length,Number(!!q.moves[i]?.program))
      if(matches.length)assert.deepEqual(matches[0].program,q.moves[i].program)
      t.branch.push(g)
      t.focus.push(matches[0]??null)
      t.meta.push(m?{mode:m.mode,role:m.role,first:m.first,visits:m.visits}:null)
    }
  }
  return {branch,focus,rows:[...series.values()]}
}
export function evaluate({until=1,verify=false}={}){
  assert.ok(Number.isSafeInteger(until)&&until>=1&&until<=4)
  const rank=json(join(home,'../rank'),'summary'),sources={},rows=[]
  for(const group of groups){
    const {branch,focus,rows:set}=cohort(group,until,rank)
    sources[group]={branch,focus}
    rows.push(...set)
  }
  assert.equal(rows.length,181)
  const method='ranked = new branch, random = existing focus. One next trial on each mutually unsolved map. Root cost is the best loss at entry including all archived rank alternatives. Extra history informs branch only. Descriptive, not a controlled comparison of total search cost.'
  const study={sources,method,...paired(rows,until)}
  write(join(root,'comparison'),'until-'+until,study,verify)
  return study
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},verify:{type:'boolean'}}})
  if(v.until)v.until=Number(v.until)
  const {initial,steps}=evaluate(v)
  const {stats,cumulative,byFirstRole,byFirstMode,missing}=steps.at(-1)
  console.log(JSON.stringify({initial,cumulative,missing,byFirstRole,byFirstMode,all:stats?.all}))
}
