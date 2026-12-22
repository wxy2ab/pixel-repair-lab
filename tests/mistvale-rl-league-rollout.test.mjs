import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {infer} from '../scripts/mistvale-rl-actor.mjs'
import {random} from '../scripts/mistvale-rl-menu.mjs'
import {forecast,blend,priors,trust,trustLimit,guided,imitationTurn,choose,ways,turnOrder,actor,shadow}
  from '../scripts/mistvale-rl-league-policy.mjs'
import {recorder,parse,POLICY,TEACHER,NONE,MAGIC,LIMIT} from '../scripts/mistvale-rl-league-rollout.mjs'

const S=4,A=3,H=2
test('imitation leaves the unused watch fallback cold and restores the native planner',()=>{
  let calls=0
  const M={
    v1312Turn(s,model){return this.v13Reserve(s,model.arm)},
    v12dTurn(s){calls++;return {next:()=>s.backup}},
    v13Reserve(s,k){
      const onward=this.v12dTurn(s)
      if(s.fail)throw Error('bad position')
      return {next:()=>k===1?s.watch:onward.next(s)}
    }
  }
  const {v12dTurn,v13Reserve}=M,s={watch:'hold',backup:'charge'}
  assert.equal(imitationTurn(M,s,{arm:1}).next(),'hold')
  assert.equal(calls,0)
  assert.equal(imitationTurn(M,s,{arm:2}).next(),'charge')
  assert.equal(calls,1)
  assert.throws(()=>imitationTurn(M,{fail:true},{arm:1}),/bad position/)
  assert.equal(M.v12dTurn,v12dTurn)
  assert.equal(M.v13Reserve,v13Reserve)
  assert.equal(M.v1312Turn(s,{arm:1}).next(),'hold')
  assert.equal(calls,2)
})

function frame(rand,c){
  return {state:Array.from({length:S},rand),features:Array.from({length:c},()=>Array.from({length:A},rand)),
    bias:Array.from({length:c},()=>rand()-.5)}
}

test('a rollout keeps every frame, ragged menus and the first empty memory',()=>{
  const rand=random(7),rec=recorder(S,A,H),inputs=[frame(rand,3),frame(rand,5),frame(rand,2)]
  rec.add({k:0,r:1,mode:POLICY,input:inputs[0],pick:2,logp:-.5,value:.25,raw:40})
  rec.add({k:1,r:1,mode:TEACHER,input:inputs[1],pick:4,logp:-1.5,value:.75,previous:[.1,-.2],raw:70000})
  rec.add({k:0,r:2,mode:POLICY,input:inputs[2],pick:0,logp:-.125,value:.5,previous:new Float64Array([.3,.4]),raw:2,
    hint:1})
  assert.deepEqual([rec.n,rec.m],[3,10])
  const file=rec.finish({winner:1,seats:['learner','v1312']})
  const {header,arrays}=parse(file)
  assert.deepEqual([header.S,header.A,header.H,header.n,header.m],[S,A,H,3,10])
  assert.deepEqual(header.meta,{winner:1,seats:['learner','v1312']})
  assert.deepEqual([...arrays.seat],[0,1,0])
  assert.deepEqual([...arrays.round],[1,1,2])
  assert.deepEqual([...arrays.kind],[POLICY,TEACHER,POLICY])
  assert.deepEqual([...arrays.count],[3,5,2])
  assert.deepEqual([...arrays.chosen],[2,4,0])
  // No advice, the teacher's own command, the advice of v13.12 at a learner decision.
  assert.deepEqual([...arrays.hint],[NONE,4,1])
  assert.deepEqual([...arrays.raw],[40,65535,2])
  assert.deepEqual([...arrays.logp],[-.5,-1.5,-.125])
  assert.deepEqual([...arrays.value],[.25,.75,.5])
  assert.deepEqual([...arrays.h0],[0,0,...new Float32Array([.1,-.2,.3,.4])])
  assert.deepEqual([...arrays.state],[...Float32Array.from(inputs.flatMap(t=>t.state))])
  assert.deepEqual([...arrays.bias],[...Float32Array.from(inputs.flatMap(t=>t.bias))])
  assert.deepEqual([...arrays.feat],[...Float32Array.from(inputs.flatMap(t=>t.features.flat()))])
  // The layout is what the NumPy reader relies on.
  const raw=gunzipSync(file)
  assert.equal(raw.toString('latin1',0,4),MAGIC)
  for(const spec of Object.values(header.arrays))assert.equal(spec.offset%8,0)
  assert.ok(header.arrays.value.offset<header.arrays.state.offset)
  assert.ok(header.arrays.hint.offset<header.arrays.state.offset)
})

test('invalid frames are rejected before they reach a file',()=>{
  const rand=random(9),ok=()=>({k:0,r:1,mode:POLICY,input:frame(rand,3),pick:1,logp:-1,value:.5})
  const bad=change=>{
    const rec=recorder(S,A,H),item=ok()
    change(item)
    assert.throws(()=>rec.add(item))
  }
  bad(t=>{t.pick=3})
  bad(t=>{t.mode=2})
  bad(t=>{t.k=4})
  bad(t=>{t.logp=NaN})
  bad(t=>{t.input.state[1]=Infinity})
  bad(t=>{t.input.features[2]=[1,2]})
  bad(t=>{t.input.bias.pop()})
  bad(t=>{t.previous=[1,2,3]})
  bad(t=>{t.input.features.length=1;t.input.bias.length=1;t.pick=0})
  bad(t=>{t.hint=3})
  bad(t=>{t.hint=-1})
  bad(t=>{t.mode=TEACHER;t.hint=0})
  assert.throws(()=>recorder(S,A,0))
  assert.throws(()=>parse(Buffer.from('nonsense')))
})

test('forecast repeats the arithmetic of infer for every offered action',()=>{
  const rand=random(11),D=3
  const matrix=n=>Float32Array.from({length:n},()=>2*rand()-1)
  const net={H,D,W:matrix(S*H),R:matrix(H*H),K:matrix((H+1)*D),F:matrix(A*D),V:matrix(H+1)}
  let memory
  for(let step=0;step<6;step++){
    const input=frame(rand,2+step),all=forecast(net,input,memory)
    const greedy=infer(net,input,memory,null)
    assert.equal(all.best,greedy.chosen)
    assert.equal(all.logp[greedy.chosen],greedy.logp)
    assert.equal(all.value,greedy.value)
    assert.deepEqual(all.h,greedy.h)
    assert.ok(Math.abs(all.logp.reduce((n,x)=>n+Math.exp(x),0)-1)<1e-12)
    // A sampled choice reports the same probability as the full forecast.
    const drawn=infer(net,input,memory,random(100+step))
    assert.equal(all.logp[drawn.chosen],drawn.logp)
    memory=all.h
  }
  assert.deepEqual(Object.keys(priors),['tempo','muster','none'])
})

test('a blended prior gives the hint a fixed share and keeps the order of the rest',()=>{
  const bias=[.5,-1,2,0],p=bias.map(Math.exp),sum=p.reduce((a,b)=>a+b)
  const mixed=blend(bias,1,.2).map(Math.exp)
  assert.ok(Math.abs(mixed.reduce((a,b)=>a+b)-1)<1e-12)
  for(const [i,x] of mixed.entries())assert.ok(Math.abs(x-((i===1?.8:0)+.2*p[i]/sum))<1e-12)
  // A hint that the prior nearly rules out still gets its share, and nothing becomes impossible.
  const far=blend([0,-900,0],1,.05)
  assert.ok(Math.abs(Math.exp(far[1])-.95)<1e-12&&far.every(Number.isFinite))
  assert.ok(blend([0,-900,0],0,.05)[1]>-700)
  for(const [i,share] of [[4,.2],[-1,.2],[1,0],[1,1]])assert.throws(()=>blend(bias,i,share))
})

test('the weight of the hint follows the recurrent step of the actor and stays bounded',()=>{
  const rand=random(31),noise=n=>Float32Array.from({length:n},()=>rand()*2-1)
  const net={H,D:2,W:noise(S*H),R:noise(H*H),K:noise((H+1)*2),F:noise(A*2),V:noise(H+1)}
  const input=frame(rand,4),previous=[.3,-.6]
  assert.equal(trust(net,input,previous),0)
  net.T=Float32Array.from([.4,-1.1,.7])
  // The recurrent state that infer() reaches from the same input.
  for(const memory of [undefined,previous]){
    const {h}=infer(net,input,memory,null)
    const raw=net.T[0]+h[0]*net.T[1]+h[1]*net.T[2]
    assert.ok(Math.abs(trust(net,input,memory)-trustLimit*Math.tanh(raw/trustLimit))<1e-12)
  }
  net.T=Float32Array.from([50,0,0])
  assert.ok(Math.abs(trust(net,input,previous)-trustLimit)<1e-9)
  net.T=Float32Array.from([-50,0,0])
  assert.ok(Math.abs(trust(net,input,previous)+trustLimit)<1e-9)
  net.T=Float32Array.from([1,2])
  assert.throws(()=>trust(net,input,previous),/RL weights T/)
})

test('where the menu holds only the end of the turn, a mentor seat goes on with its controller',()=>{
  // An army that leaves the menu no room: the turn is at its command limit from the first command on,
  // so the masked engine is never asked.
  const view={round:7,units:{filter:()=>({length:-9})}}
  const commands=[{kind:'move',id:1,x:2,y:3},{kind:'economy',op:'buy',type:'ore'},{kind:'march'},{kind:'end'}]
  const controller=()=>{
    let i=0
    return {next:()=>commands[i++]}
  }
  const limits=[],asked=[]
  const options={onLimit:round=>limits.push(round),onDecision:x=>asked.push(x)}
  const mentor=guided(null,controller,{},{...options,explore:.05})(view)
  assert.deepEqual(commands.map(()=>mentor.next(view)),commands)
  // One report for the turn, and no decision of the network.
  assert.deepEqual(limits,[7])
  assert.equal(asked.length,0)
  // A controller without a command ends the turn.
  const silent=guided(null,()=>({next:()=>null}),{},{...options,explore:.05})(view)
  assert.deepEqual(silent.next(view),{kind:'end'})
  // Without a mentor the network plays alone, and its turn ends at the limit.
  const alone=guided(null,controller,{},{...options,explore:0})(view)
  assert.deepEqual(alone.next(view),{kind:'end'})
  assert.deepEqual(limits,[7,7,7])
  assert.equal(asked.length,0)
})

test('a full rollout refuses every later frame and keeps what it holds',()=>{
  const rand=random(11),inputs=[frame(rand,3),frame(rand,5),frame(rand,2)]
  const item=(k,input)=>({k,r:1,mode:POLICY,input,pick:0,logp:-.5,value:.5,raw:9})
  // A frame takes four bytes for each number of its state, memory, options and biases.
  const size=c=>4*(S+H+c*(A+1))
  const rec=recorder(S,A,H,size(3)+size(5)-1)
  assert.equal(rec.add(item(0,inputs[0])),true)
  assert.equal(rec.full,false)
  assert.equal(rec.add(item(1,inputs[1])),false)
  // The third frame would fit, but a seat must keep an unbroken run of decisions.
  assert.equal(rec.add(item(0,inputs[2])),false)
  assert.deepEqual([rec.n,rec.m,rec.full],[1,3,true])
  const {header,arrays}=parse(rec.finish({}))
  assert.deepEqual([header.n,header.m,[...arrays.count]],[1,3,[3]])
  assert.deepEqual([...arrays.feat],[...Float32Array.from(inputs[0].features.flat())])
  // An invalid frame is still an error, and the usual size leaves room for whole games.
  assert.throws(()=>rec.add({...item(0,inputs[2]),pick:7}))
  assert.throws(()=>recorder(S,A,H,0))
  const whole=recorder(S,A,H)
  assert.ok(inputs.every((input,k)=>whole.add(item(k,input))))
  assert.deepEqual([whole.n,whole.full],[3,false])
  assert.ok(LIMIT<2**32)
})

test('a seat that does not draw takes the most likely command, or the most likely kind first',()=>{
  const options=[{kind:'end'},{kind:'move',id:1,x:1,y:1},{kind:'move',id:1,x:2,y:1},{kind:'move',id:2,x:5,y:5},
    {kind:'economy',op:'buy',type:'wood',amount:1}]
  const logp=[.3,.2,.25,.15,.1].map(Math.log)
  assert.deepEqual(ways,['flat','kind'])
  // The end of the turn is the most likely single command, but the moves hold 0.6 between them.
  assert.equal(choose(options,logp),0)
  assert.equal(choose(options,logp,'flat'),0)
  assert.equal(choose(options,logp,'kind'),2)
  // A kind that holds the most alone is taken by both.
  const sure=[.55,.2,.1,.1,.05].map(Math.log)
  assert.equal(choose(options,sure,'kind'),0)
  // The first of equals wins: among commands, and among kinds in the order of the options.
  assert.equal(choose(options,[0,0,0,0,0],'flat'),0)
  assert.equal(choose(options.slice(0,3),[.5,.25,.25].map(Math.log),'kind'),0)
  assert.equal(choose(options.slice(1),[.25,.25,.25,.25].map(Math.log),'kind'),0)
  // Any constant added to every score changes nothing, however far from zero.
  assert.equal(choose(options,logp.map(x=>x-900),'kind'),2)
  assert.equal(choose([{kind:'end'}],[0],'kind'),0)
  assert.throws(()=>choose(options,logp,'unit'),/Unknown way/)
  assert.throws(()=>choose(options,logp.slice(1),'kind'),/Invalid forecast/)
  assert.throws(()=>choose([],[],'flat'),/Invalid forecast/)
  // A seat is refused a way it does not know before any game starts.
  for(const seat of [actor,(M,net,o)=>guided(M,()=>null,net,o),(M,net,o)=>shadow(M,()=>null,net,o)])
    assert.throws(()=>seat(null,{},{way:'unit'}),/Unknown way/)
})

test('a followed turn is read without regard to the order of its commands',()=>{
  const a={kind:'move',id:1,x:3,y:4},b={kind:'move',id:2,x:6,y:1},buy={kind:'economy',op:'buy',type:'wood',amount:2}
  const build={kind:'economy',op:'build',type:'mill',x:2,y:2},hit={kind:'attack',id:1,target:9,attack:0}
  const end={kind:'end'},commands=[a,b,buy,build,hit,end]
  const read=(at,pick)=>turnOrder(commands,[{at,pick}])[0]
  const none={exact:false,next:false,later:false},later={exact:false,next:false,later:true}
  const next={exact:false,next:true,later:true},exact={exact:true,next:true,later:true}
  // The same command, also when it is another object with the same fields.
  assert.deepEqual(read(0,{...a}),exact)
  assert.deepEqual(read(5,{kind:'end'}),exact)
  // The other unit's move comes next for that unit: only the order among units differs.
  assert.deepEqual(read(0,b),next)
  // Unit 1 attacks later, but its command at this step is another one.
  assert.deepEqual(read(0,hit),later)
  // From the step of unit 2, the attack is the next command of unit 1.
  assert.deepEqual(read(1,hit),next)
  // Commands without a unit form one sequence: the purchase comes before the building.
  assert.deepEqual(read(0,buy),next)
  assert.deepEqual(read(0,build),later)
  assert.deepEqual(read(2,build),later)
  // A command that was given earlier, one that is never given, another destination of the same unit.
  assert.deepEqual(read(1,a),none)
  assert.deepEqual(read(0,{kind:'recruit',type:'spear',x:1,y:1}),none)
  assert.deepEqual(read(0,{...a,x:4}),none)
  // Ending the turn early is never the right command given later.
  assert.deepEqual(read(0,end),none)
  assert.deepEqual(read(4,end),none)
  // Several frames of a turn, and a step at which the controller gave no command.
  assert.deepEqual(turnOrder([null,a,end],[{at:0,pick:a},{at:1,pick:a},{at:2,pick:a}]),[next,exact,none])
  assert.deepEqual(turnOrder(commands,[]),[])
})
