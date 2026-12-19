import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {get,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {sha,cli,save} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {pack,sandbox} from './mistvale-evolution-inlet-jetty-web.mjs'
import {route} from './mistvale-evolution-inlet-jetty-duel.mjs'
const sprint=join(home,'jetty-sprint','5d2d2de10b059749b03ce26c1acc0da2290f7bf837a1e88065c72ccf10de920b')
const response=join(home,'jetty-sanctuary-response','56ec2f7e3fe6f92dfb9ddae1127eb29f3758a7de1838c2ee803cb7ab2593719a')
const eq=assert.deepEqual
const revision=sha(readFileSync(new URL(import.meta.url)))
const plain=x=>JSON.parse(JSON.stringify(x))
async function examples(){
  const {verified}=await import('./mistvale-evolution-cairn-arena.mjs')
  const {terminal}=await import('./mistvale-evolution-fork-play.mjs')
  const S=get(sprint,'plan'),R=get(response,'plan')
  eq([S.split,R.split,S.opponent,S.engine],['search','search',R.opponent,R.engine])
  eq([digest(S),digest(R)],['45e0890a13a2449367fbcafa1575576ca65c0fd3a20bc7aa30af41421d46ff42',
    '56ec2f7e3fe6f92dfb9ddae1127eb29f3758a7de1838c2ee803cb7ab2593719a'])
  return R.cases.map(({map,seat})=>{
    const {i,index}=map,arm=route(map.config),west=arm==='west'
    const j=S.tasks.findIndex(t=>t.i===i&&t.seat===seat)
    assert.ok(j>=0)
    eq(S.maps.find(t=>t.i===i),map)
    const row=west?get(sprint,'seat-'+j):get(response,'case-'+i+'-'+arm)
    const {one,receipt,link}=verified(west?sprint:response,digest(west?S:R),map,seat,arm)
    eq([row.i,row.seat,west?row.links[arm]:row.link,west?row.results[arm]:row.y],
      [i,seat,link,terminal(one.data,seat)])
    eq([receipt.hash,receipt.n,receipt.repairs,one.data.repairs],[one.data.hash,one.data.trace.length,0,[]])
    return {i,index,map,seat,arm,one,link}
  })
}
export async function replay(api,cases){
  const {open}=await import('./mistvale-v138-ffa.mjs')
  const {native}=await import('./mistvale-evolution-toll-eval-control.mjs')
  const {installKnownForts}=await import('./mistvale-evolution-known-forts.mjs')
  const M=native(),undo=installKnownForts(M),matches=[]
  try{
    for(const t of cases){
      const {i,index,seat,arm,map,one,link}=t,d=one.data
      const g=open(map.config),votes=[],log=[],player=api.driver(M,()=>{},v=>votes.push(plain(v)))
      let turn,round,orphan=false
      try{
        eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[d.combat,map.terrain])
        for(const [offset,[k,r,a]] of d.trace.entries()){
          eq([g.side,g.s.round],[k,r])
          const alive=g.s.units.some(u=>!u.side&&u.type==='leader')
          if(!alive&&!orphan){g.remnantTurns[k]++;orphan=true}
          if(k===seat&&alive){
            const v=g.view()
            v.config.seed=0
            const keys=['mapOf','moves','wildUnits','wildAt','scenarioMap','preview','inReach','targets']
            const before=keys.map(key=>M[key])
            if(round!==r){turn=player(v);round=r}
            const action=plain(turn.next(v))
            eq(keys.map(key=>M[key]),before)
            eq(player.choice(),arm)
            eq(action,a,'Command mismatch '+i+'/'+seat+' at '+offset)
            log.push([offset,r,action])
          }
          assert.ok(g.act(a))
          if(k!==g.side||a.kind==='end')orphan=false
        }
        eq(votes.filter(v=>v.stage==='routing'),[{stage:'routing',round:1,arm}])
        eq(g.result(),d.result)
        assert.ok(log.length)
        matches.push({n:map.players,index,i,seat,arm,fog:map.config.fog,link,trace:d.hash,
          commands:log.length,through:log.at(-1)[1],exact:digest(log)})
      }finally{g.dispose()}
    }
  }finally{undo()}
  return matches
}

export async function check(verify){
  const {key,manifest,folder}=await pack(true)
  const js=readFileSync(join(folder,'jetty.js'),'utf8')
  eq(sha(js),manifest.js)
  const api=sandbox(js),choices=[]
  for(const sides of [2,3,4])for(const victory of ['leaders','eliminate'])for(const fog of ['all','partial','off']){
    const c={sides,victory,fog},arm=route(c)
    eq(api.route(c),arm)
    if(sides!==2||victory!=='leaders')eq(arm,'base')
    choices.push({...c,arm})
  }
  const cases=await examples(),matches=await replay(api,cases)
  eq([...new Set(matches.map(t=>t.arm))].sort(),['refuge','west'])
  const report={key,revision,choices,matches,commands:matches.reduce((a,t)=>a+t.commands,0)}
  save(folder,'vm-'+digest(report)+'.json',JSON.stringify(report,null,2)+'\n',verify)
  console.log(folder,report.commands,matches.map(t=>[t.i,t.arm,t.commands]))
}
if(import.meta.main)await check(cli())
