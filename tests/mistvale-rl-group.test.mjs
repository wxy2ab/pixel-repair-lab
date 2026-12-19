import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {runInNewContext} from 'node:vm'
import {fileURLToPath} from 'node:url'
import {S,A,network,player,infer} from '../scripts/mistvale-rl-actor.mjs'
import {kinds,random,newTurn} from '../scripts/mistvale-rl-menu.mjs'
import {groupedPlayer,groupedInfer} from '../scripts/mistvale-rl-group.mjs'
import {M} from '../scripts/mistvale-free-for-all.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {installDelta} from '../scripts/mistvale-evolution-delta-parity.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'

const eq=assert.deepEqual
function fixture(){
  const W=new Array(S).fill(0),F=new Array(A).fill(0)
  W[0]=.5
  F[1+kinds.indexOf('move')]=1
  return network({s:S,a:A,action:1,hidden:1,format:1,weights:{W,F,R:[1],K:[1,0],V:[0,1]}})
}
const make=bias=>({state:Array(S).fill(.1),features:bias.map(()=>Array(A).fill(0)),bias})
const options=(...list)=>list.map(kind=>({kind}))

test('sum mass across nonadjacent actions, then take the likeliest action of that kind',()=>{
  const net=fixture(),k=options('end','move','attack','move')
  const input=make([.35,.12,.25,.28].map(p=>Math.log(p)+1200))
  const r=groupedInfer(net,input,null,k)
  eq([r.plain,r.chosen],[0,3])
  const sampled=infer(net,input,null,()=>.85)
  eq([r.logp,r.h,r.value],[sampled.logp,sampled.h,sampled.value])
  assert.ok(Math.abs(Math.exp(r.logp)-.28)<1e-12)
  // Equal individual logits, equal group mass, then a singleton menu.
  eq(groupedInfer(net,make([0,0,0,0]),null,options('attack','move','move','attack')).chosen,0)
  eq(groupedInfer(net,make([0,0,0]),null,options('end','move','move')).chosen,1)
  eq(groupedInfer(net,make([0]),null,options('end')).logp,0)
  assert.throws(()=>groupedInfer(net,input,null,options('end')),/menu shape/)
  assert.throws(()=>groupedInfer(net,make([0,NaN]),null,options('end','move')),/forecast/)
})

test('original inference independently reconstructs every probability and both recurrent outputs',()=>{
  const rng=random(9),vector=n=>Array.from({length:n},()=>.2*(rng()-.5))
  const h=5,d=4
  const net=network({s:S,a:A,action:d,hidden:h,format:1,weights:{
    W:vector(S*h),F:vector(A*d),R:vector(h*h),K:vector((h+1)*d),V:vector(h+1)
  }})
  let previous
  for(const count of [4,19,32,9]){
    const actions=Array.from({length:count},(_,i)=>({kind:kinds[i%5]}))
    const input={state:vector(S),features:actions.map(()=>vector(A)),bias:vector(count)}
    const before=structuredClone({input,previous})
    const ordinary=infer(net,input,previous,null)
    const y=groupedInfer(net,input,previous,actions)
    eq([y.h,y.value,y.plain],[ordinary.h,ordinary.value,ordinary.chosen])
    const probabilities=[],groups=new Map()
    let cdf=0
    for(const [i,{kind}] of actions.entries()){
      // All fixture logits are small. Draw just inside each next CDF
      // interval, so actor.infer supplies each logp without reimplementing K/F.
      const sample=infer(net,input,previous,()=>cdf+1e-8)
      eq(sample.chosen,i)
      probabilities.push(sample.logp)
      const p=Math.exp(sample.logp)
      cdf+=p
      groups.set(kind,(groups.get(kind)??0)+p)
    }
    assert.ok(Math.abs(1-cdf)<1e-12)
    const winning=[...groups].sort((a,b)=>b[1]-a[1])[0][0]
    const best=actions.map((a,i)=>a.kind===winning?probabilities[i]:-Infinity)
    eq(y.chosen,best.indexOf(Math.max(...best)))
    eq(y.logp,probabilities[y.chosen])
    eq({input,previous},before)
    previous=y.h
  }
})

test('the same SEARCH menu and seed yield the same proposals, with memory tracking the executed move',()=>{
  const config={seed:1452988511,sides:3,races:[0,3,5],race:0,mode:'city',size:3,
    victory:'eliminate',fog:'partial',richness:2,project:'off',buildings:6}
  const undo=installKnownForts(M),mask=installDelta(M),g=open(config)
  try{
    const net=fixture(),rows=[],ref=[]
    const settings={seed:103,cap:64,greedy:true}
    const v=g.view()
    v.config.seed=0
    const plain=mask.wrap(player(M,net,{...settings,onDecision:e=>ref.push(e)}))(v)
    const group=mask.wrap(groupedPlayer(M,net,{...settings,onDecision:e=>rows.push(e)}))(v)
    eq(plain.next(v),{kind:'end'})
    const a=group.next(v)
    eq(a.kind,'move')
    eq(rows[0].plain,ref[0].chosen)
    for(const key of ['options','raw','round','seat','input','previous','h','value'])eq(rows[0][key],ref[0][key])
    assert.ok(g.act(a))
    const next=g.view()
    next.config.seed=0
    const b=group.next(next)
    eq(rows[1].previous,rows[0].h)
    eq(rows[1].h[0],Math.tanh(.5+rows[0].h[0]))
    const ordinary=infer(net,rows[1].input,rows[1].previous,null)
    eq(rows[1].plain,ordinary.chosen)
    eq(b,rows[1].options[rows[1].chosen])
    assert.ok(g.act(b))
  }finally{g.dispose();mask.close();undo()}
})

test('the limit forces end without an extra inference and resets on a new turn',()=>{
  const u={side:0,id:1,hp:10,type:'infantry',mp:4,x:0,y:0}
  const v={side:0,seat:0,round:2,phase:'playing',config:{sides:2},units:[u]}
  const m={moves:()=>[{x:1,y:0}],mapOf:()=>({w:2,h:1,tiles:['..']}),
    targets:()=>[],abilities:()=>[],promotable:()=>false,recruitCells:()=>[],
    stats:()=>({hp:10,mp:4,attacks:[],reach:1}),evasion:()=>0,formation:()=> 'line',
    skillPoints:()=>0,skillCap:()=>0,skillEffects:()=>({list:[]}),combatProfile:()=>({}),
    auraOf:()=>null,groundPower:()=>0,distance:(a,b)=>Math.abs(a.x-b.x)}
  const events=[],limited=[]
  const start=groupedPlayer(m,fixture(),{onDecision:t=>events.push(t),onLimit:r=>limited.push(r)})
  const turn=start(v),limit=newTurn(v).limit
  for(let i=0;i<limit;i++)eq(turn.next().kind,'move')
  eq(turn.next(),{kind:'end'})
  eq([events.length,limited],[limit,[2]])
  eq(start({...v,round:3}).next().kind,'move')
  eq(events.at(-1).previous,events[limit-1].h)
})

test('the group decoder bundles in a browser-only closure with external weights',async()=>{
  const path=fileURLToPath(new URL('../scripts/mistvale-rl-group.mjs',import.meta.url))
  const b=await build({entryPoints:[path],write:false,bundle:true,platform:'browser',format:'iife',
    globalName:'Group',minify:true,target:'es2022'})
  const api=runInNewContext(b.outputFiles[0].text+'\n;Group',{},
    {contextCodeGeneration:{strings:false,wasm:false}})
  eq(typeof api.groupedPlayer,'function')
  const y=api.groupedInfer(fixture(),make([0,-.25,-.1]),null,options('end','move','move'))
  eq([y.plain,y.chosen],[0,2])
})
