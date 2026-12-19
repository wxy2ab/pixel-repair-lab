import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {pack,frozen,player} from '../scripts/mistvale-evolution-inlet-lance-sentry-web.mjs'
import {digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {choose} from '../scripts/mistvale-evolution-inlet-lance-sortie-timing.mjs'
import {root as pace} from '../scripts/mistvale-evolution-inlet-lance-sortie-pace.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {model}=frozen(),eq=assert.deepEqual
function city(changes={}){
  const votes=[],events=[]
  const leader={side:0,type:'leader',hp:10,id:2},foe={side:1,type:'leader',hp:1,id:7,x:3,y:4}
  const v={side:0,seat:1,round:1,phase:'playing',fog:{},units:[leader,foe],
    config:{mode:'city',project:'trade',sides:2,victory:'leaders',race:1,size:3,
      richness:2,fog:'partial',townLimits:{actions:2},get seed(){throw Error('private seed')},
      get races(){throw Error('private races')},...changes},eco:{projects:[{type:'trade'}]}}
  const M={explored:(s,p)=>p.x===3&&p.y===4,mapOf:()=>({rules:{city:true,buildings:3,project:'trade'}}),
    projects:{trade:{stages:[{},{},{cost:{wood:2}}]}},projectLevel:()=>2,ecoCount:()=>3,
    ecoStock:()=>({wood:2}),economy:{projectReady:()=>true,quote:()=>({gold:0})}}
  const base=()=>({next:s=>s.units.length>1?{kind:'attack',target:foe.id,id:leader.id}:{kind:'end'}})
  const start=player((M,ctx,base)=>base,model)(M,{notify:e=>events.push(e)},base,t=>votes.push(t))
  return {v,leader,start,votes,events}
}
test('frozen model preserves both departure switches as well as a later departure',()=>{
  eq(digest(model.timing),'917c2b123ecce87f99419c296febedc800743ad266dac1c2d700e6ae43fe5345')
  for(const [index,i,arm] of [[30,8304,'column'],[38,8022,'column'],[15,7194,'arrow']]){
    const row=get(pace,'commit-'+index)
    eq([row.i,row.choice,choose(model.timing,row.obs.x)],[i,arm,arm])
  }
  eq(choose(model.timing,null),'arrow')
  eq(choose({weights:[.025],margin:.025},[1]),'arrow')
})
test('reusing the frozen checkpoint differs from the earlier sequential choices',()=>{
  const changed={warm:0,pilot:0,historical:0}
  let chain=digest(get(pace,'plan'))
  for(let j=0;j<39;j++){
    const t=get(pace,'commit-'+j),r=get(pace,'closed-'+j)
    eq([t.chain,r.chain,r.commit,t.choice],[chain,chain,digest(t),r.choice])
    const arm=choose(model.timing,t.obs.x)
    if(arm!==t.choice){
      eq([t.choice,arm],['arrow','column'])
      changed[t.track]++
    }
    chain=digest(r)
  }
  eq(chain,get(pace,'through-378').chain)
  eq(changed,{warm:6,pilot:1,historical:1})
})
test('base opens normally and can finish after a witnessed kill, scoped to one game',()=>{
  const {v,leader,start,votes,events}=city(),turn=start(v)
  eq(turn.next(v).kind,'attack')
  v.units=[leader]
  eq(turn.next(v),{kind:'economy',op:'project',type:'trade'})
  eq(events.map(e=>e.stage),['sortie-finish'])
  eq(votes,[{stage:'opening',arm:'base',round:1}])
  const fresh=city()
  eq(fresh.start(v).next(v),{kind:'end'})
  eq(fresh.events,[])
})
test('unsupported duels and multiplayer always preserve the ordinary plan',()=>{
  for(const change of [{sides:3},{sides:4},{townLimits:null},{victory:'eliminate'},{stages:[]}]){
    const {v,start,votes,events}=city(change)
    const turn=start(v)
    eq(turn.next(v).kind,'attack')
    v.units.pop()
    eq(turn.next(v),{kind:'end'})
    eq([votes,events],[[],[]])
  }
})
test('local HTML and script rebuild exactly without the raw archive or any labels',async()=>{
  const {folder,manifest}=await pack(true)
  eq([manifest.policy,manifest.modelBytes],[digest(model),821])
  eq(Object.keys(model),['opening','timing'])
  eq(Object.keys(model.timing),['weights','margin'])
  assert.ok(model.opening.length===6&&model.opening.every(p=>p.length===2&&p.every(Number.isFinite)))
  assert.doesNotMatch(readFileSync(join(folder,'sentry.js'),'utf8'),
    /\b(?:labels|trials|swing|replay|timingSeal|winner|outAt|trace|terrainHash)\b/i)
})
