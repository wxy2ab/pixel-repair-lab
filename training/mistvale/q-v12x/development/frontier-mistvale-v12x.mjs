// Extra distribution shift. All maps have random neutrals, frontier
// mechanics, complete fog and a single town action per turn.
import assert from 'node:assert/strict'
import {M,dir} from './mistvale-v12x-runtime.mjs'
import {src,sha,output,batch} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url),digest=o=>sha(JSON.stringify(o))
const versions=['v11','v12x']
const jobs=Array.from({length:48},(_,j)=>{
  const race=j%6,b=Math.floor(j/6),sides=3+(b%2)
  const city=!!(b&2),victory=b&4?'eliminate':'leaders'
  return {seed:97000000+j,size:3+((race+b+(b>>2))%2),difficulty:2,race,length:1,
    mode:city?'city':'war',victory,sides,fog:'all',frontier:'all',neutral:'random',
    townLimits:{actions:1,trade:1},richness:1+(race+b)%3,
    ...(city?{buildings:5+(race+b)%2,project:['beacon','trade','either'][(race+b)%3]}:{})}
})
const identity=digest([src(file),M.v11Model,M.v12xModel,jobs,
  ...['../games/mistvale/v12-wide.js','../games/mistvale/v12x-policy.js']
  .map(f=>src(new URL(f,file)))])
function play(s,p,limit){
  const own=new Set(s.units.filter(u=>!u.side).map(u=>u.id)),log=[]
  let casualties=0,turns=0
  while(s.phase==='playing'){
    const {side,round}=s,driver=side?null:M[p+'Turn'](s)
    if(!side)turns++
    let n=0
    do{
      const a=side?M.ai(s):driver.next(s)
      assert.ok(a&&++n<=6*s.units.length+150)
      log.push([round,side,a])
      const changes=M.act(s,a)
      assert.ok(changes,'Illegal command '+JSON.stringify(a))
      for(const e of changes)if(e.kind==='death'&&own.delete(e.id))casualties++
      for(const u of s.units)if(!u.side)own.add(u.id)
    }while(s.phase==='playing'&&s.side===side&&s.round===round)
    assert.ok(M.valid(s))
  }
  const leader=s.units.find(u=>!u.side&&u.type==='leader')
  const hp=leader?.hp??0,maxHP=leader?M.stats(leader).hp:0
  const won=s.phase==='won',decisive=won&&s.round*5<=2*limit&&casualties<=1&&maxHP>0&&hp*4>=3*maxHP
  return {won,decisive,turns,rounds:s.round,reason:s.reason,casualties,commands:log.length,log,hp,maxHP}
}
function run(config){
  const row={config}
  for(const p of versions){
    const s=M.createExpedition(config),m=M.mapOf(s)
    assert.ok(M.v12WideSupported(s)&&s.fog&&m.fog.mode==='all')
    assert.ok(s.config.neutral==='random'&&s.config.frontier==='all')
    assert.equal(M.townLimits(s).actions,1)
    assert.equal(M.townLimits(s).trade,1)
    const hash=digest([s,m])
    row.opening??=hash
    assert.equal(row.opening,hash)
    const g=play(s,p,m.limit)
    row[p]={won:g.won,decisive:g.decisive,turns:g.turns,rounds:g.rounds,
      reason:g.reason,casualties:g.casualties,commands:g.commands,trace:digest(g),
      hp:g.hp,maxHP:g.maxHP,limit:m.limit,final:digest(s)}
  }
  return row
}
const results=await batch(file,identity,jobs,run,process.argv[2])
if(results){
  assert.equal(new Set(results.map(r=>r.opening)).size,48)
  const scores=group=>Object.fromEntries(versions.map(p=>{
    const n=key=>group.reduce((t,g)=>t+Number(g[p][key]),0)
    return [p,{played:group.length,wins:n('won'),decisive:n('decisive'),
      casualties:n('casualties'),rounds:n('rounds')}]
  }))
  const groups=Object.fromEntries(['sides','mode','victory','richness'].map(k=>[k,
    Object.fromEntries(Object.entries(Object.groupBy(results,r=>r.config[k])).map(([v,g])=>[v,scores(g)]))]))
  const overall=scores(results)
  console.log(overall,groups.sides)
  output(new URL('frontier.json',dir),JSON.stringify({identity,overall,groups,results},null,2)+'\n')
}
