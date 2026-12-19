import test from 'node:test'
import assert from 'node:assert/strict'
import {arms,elect,player} from '../scripts/mistvale-evolution-relay-policy.mjs'
import {features,fit,learn,predict,pure,reward,better,best,compare,propose}
  from '../scripts/mistvale-evolution-relay-learn.mjs'

// Synthetic terminal summaries and menus only. No game runtime or archives.
const config={sides:3,size:3,mode:'city',victory:'leaders',fog:'all',townLimits:{actions:2}}
const policy={split:{},classifier:{version:1,trees:{}}}
const trial=(base,hash,overrides={})=>({
  program:{base},hash,win:false,rounds:20,losses:3,actions:120,share:.25,alive:true,
  timeout:false,turns:15,attacks:4,exchanges:1,events:[],...overrides
})
const sample=row=>({config,row})
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' != '+b)
function sameWeights(a,b){
  assert.equal(a.weights.length,b.weights.length)
  a.weights.forEach((v,i)=>near(v,b.weights[i]))
}
function event(mode,role,votes={},choice=0){
  const ballots=Object.fromEntries(arms.map(name=>[name,votes[name]??0]))
  return {mode,role,ballots,choice}
}

test('Fit centers scores within each map and gives short and long rows equal total weight',()=>{
  const pair=(left,right,n=1)=>Array.from({length:n},(_,i)=>[
    trial('flank','l'+i,{share:left}),trial('bastion','r'+i,{share:right})
  ]).flat()
  const model=fit([sample(pair(0,.25))])
  assert.ok(predict(model,{base:'bastion'},config)>predict(model,{base:'flank'},config))
  assert.equal(pure(model,config)[0].program.base,'bastion')
  sameWeights(model,fit([sample(pair(.5,.75))]))
  sameWeights(model,fit([sample(pair(0,.25,5))]))
  const balanced=fit([sample(pair(0,.25)),sample(pair(.75,.5,5))])
  assert.equal(balanced.games,12)
  assert.equal(balanced.maps,2)
  sameWeights(balanced,fit([]))
  // Maps with one trajectory have no within-map contrast.
  sameWeights(model,fit([sample(pair(0,.25)),sample([trial('flank','only',{win:true})])]))
})

test('Identical command histories count once per map even with a different program name',()=>{
  const row=[trial('base','a'),trial('flank','b',{win:true})]
  const again=[...row,trial('shared','a'),trial('spearhead','b',{win:true})]
  const original=learn([sample(row)])
  assert.deepEqual(learn([sample(again)]),original)
  assert.equal(original.games,2)
  assert.equal(original.evidence.flank,1)
  const repeated=learn([sample(again),sample(row)])
  assert.equal(repeated.games,4)
  assert.equal(repeated.evidence.flank,2)
  assert.deepEqual(repeated.library,[{base:'flank'}])
  const only=fit([sample([trial('base','a'),trial('shared','a')])])
  assert.equal(only.maps,0)
  assert.equal(only.games,0)
  sameWeights(only,fit([]))
})

test('Winners outrank every proxy, then minimize rounds, losses and commands in order',()=>{
  const lost=trial('base','lost',{share:1,rounds:1,losses:0,actions:1})
  const timeout={...lost,timeout:true}
  assert.ok(reward(lost)>reward(timeout))
  assert.ok(better(lost,timeout))
  assert.equal(best([]),-1)
  const win=trial('shared','win',{win:true,rounds:90,losses:0,actions:20})
  const faster=trial('flank','fast',{win:true,rounds:89,losses:5,actions:290})
  const safer=trial('pursuit','safe',{win:true,rounds:89,losses:4,actions:300})
  const shorter=trial('bastion','short',{win:true,rounds:89,losses:4,actions:295})
  const order=[lost,win,faster,safer,shorter]
  for(let i=1;i<order.length;i++){
    assert.ok(better(order[i],order[i-1]))
    assert.ok(!better(order[i-1],order[i]))
    assert.equal(best(order.slice(0,i+1)),i)
  }
  assert.equal(best([...order,{...shorter,hash:'tie'}]),4)
  assert.deepEqual(learn([sample(order),sample([lost]),sample([win])]).library,
    [shorter.program,win.program])
})

function publicOnly(obj){
  return new Proxy(obj,{get(target,key){
    if(!Object.hasOwn(target,key))throw Error('Unexpected input '+String(key))
    return target[key]
  }})
}

test('Only public rule fields reach the model, and the voting hierarchy agrees with its arm counts',()=>{
  const rules=publicOnly({...config,townLimits:publicOnly(config.townLimits)})
  const p={base:'shared',opening:'flank',draft:'bastion','opening.draft':'spearhead'}
  const ballots={shared:1,flank:2,bastion:3,spearhead:4}
  const vote=(mode,role)=>elect(p,event(mode,role,ballots))
  assert.equal(vote('line','axis'),1)
  assert.equal(vote('opening','axis'),2)
  assert.equal(vote('line','draft'),3)
  assert.equal(vote('opening','draft'),4)
  assert.equal(elect({...p,'opening.draft':undefined},event('opening','draft',ballots)),3)
  const x=features(p,rules)
  const counts={shared:12,flank:4,bastion:3,spearhead:1}
  arms.forEach((name,i)=>near(x[i],(counts[name]??0)/20))
  assert.deepEqual(x,features(p,{...config,seat:1,seed:399,terrain:'arbitrary',combat:777}))
  assert.notDeepEqual(x,features(p,{...config,sides:2}))
  assert.throws(()=>elect({base:'missing'},event('line','axis')),/Invalid expert/)
  assert.throws(()=>features({base:'missing'},config))
})

test('Every expert observes public contact and troop changes even while another expert votes',()=>{
  const base=[],other=[]
  const p={base:'base',opening:'spearhead',growth:'bastion','line.town':'flank'}
  const keep=player(policy,{base:'base'},base),mixed=player(policy,p,other)
  function check(kind,plans,choice){
    assert.equal(keep(kind,plans),0)
    assert.equal(mixed(kind,plans),choice)
    assert.equal(elect(p,base.at(-1)),choice)
    assert.deepEqual(base.at(-1),{...other.at(-1),choice:0})
    assert.deepEqual(Object.keys(base.at(-1)).sort(),['ballots','choice','mode','role'])
    assert.deepEqual(Object.keys(base.at(-1).ballots).sort(),[...arms].sort())
    for(const j of Object.values(base.at(-1).ballots))assert.ok(plans[j])
  }
  const axis=(turn,troops,foes)=>{
    const x={turn,troops,foes,sides:3}
    return [{name:'keep',x},...[1,3].map(span=>({name:'concentrate',
      x:{...x,span,visible:0,ready:4,region:0,near:15,guarded:0,focus:1}}))]
  }
  check('edit-axis',axis(1,10,0),2)
  const next=axis(2,7,7)
  check('edit-axis',next,0)
  assert.equal(base.at(-1).ballots.spearhead,0)
  assert.equal(player(policy,{base:'spearhead'})('edit-axis',next),2)
  function menu(turn,troops,foes,types){
    const x=publicOnly({turn,troops,foes,sides:3})
    return [{name:'keep',x},...types.map(type=>({name:type,x,plan:{actions:[{type}]}}))]
  }
  check('edit-capital',menu(2,7,7,['citadel','haven','guild']),3)
  check('edit-train',menu(3,6,9,['march','ironhide','vigor']),2)
  check('edit-army',[{x:{turn:4,troops:8,foes:0,sides:3},name:'keep'}],0)
  check('edit-strike',[{x:{turn:5,troops:6,foes:0,sides:3},name:'keep'}],0)
  assert.deepEqual(base.map(e=>[e.mode,e.role]),[
    ['opening','axis'],['line','axis'],['line','town'],['pressure','growth'],
    ['advantage','draft'],['line','strike']
  ])
})

test('A match to any whole recorded path disqualifies a candidate, independent of its parent',()=>{
  const first=event('opening','axis',{flank:1,shared:1})
  const second=event('line','strike',{flank:2})
  const none=event('pressure','draft')
  const row=[trial('base','a',{events:[none,first,second]}),
    trial('shared','b',{events:[{...first,choice:1},none,none,second]})]
  assert.equal(compare({base:'flank',strike:'base'},row,0),null)
  assert.equal(compare({base:'base'},row,1),null)
  assert.equal(compare({base:'flank'},[trial('base','no-events')],0),null)
  assert.deepEqual(compare({base:'flank'},row,0),{separation:.25,flips:2,first:1})
  assert.deepEqual(compare({base:'flank'},row,1),{separation:.25,flips:1,first:3})
})

test('Search widens on the third failed round, refines winners and never schedules an equivalent path',()=>{
  const row=[trial('base','a',{events:[
    event('opening','draft',{flank:1,bastion:2}),
    event('line','strike',{flank:2,spearhead:1}),
    event('pressure','axis',{shared:1,pursuit:2})
  ]})]
  const model=learn([sample(row)]),before=structuredClone({model,row})
  const normal=propose(row,model,config,2,1),wide=propose(row,model,config,3,1)
  assert.equal(normal.wide,false)
  assert.equal(wide.wide,true)
  assert.ok(wide.generated>normal.generated)
  assert.deepEqual(wide,propose(row,model,config,3,1))
  assert.deepEqual({model,row},before)
  const won=[{...row[0],win:true}]
  const refine=propose(won,learn([sample(won)]),config,3,1)
  assert.equal(refine.wide,false)
  assert.equal(refine.refine,true)
  for(const move of [normal,wide,refine]){
    const {program,parent,first,flips,separation,score}=move
    assert.equal(parent,0)
    assert.ok(Number.isFinite(score)&&flips>0&&first>=0)
    assert.deepEqual(compare(program,row,parent),{first,flips,separation})
  }
  const same=[trial('base','b',{events:[event('opening','draft')]})]
  const allSeen=propose(same,model,config,3,1)
  assert.ok(allSeen.generated>0)
  assert.equal(allSeen.skipped,allSeen.generated)
  assert.equal(allSeen.program,undefined)
})
