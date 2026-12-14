// Paired training starts. Every option plays out to the real adjudication.
import {M} from './mistvale-v12-runtime.mjs'
import {src,sha,batch,output} from './mistvale-parallel.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
await import('../games/mistvale/v12-wide.js')
const file=new URL(import.meta.url)
const dir=new URL('../training/mistvale/q-v12x/wide/',file)
const options=M.v12WideNames.map((_,k)=>k)
const configs=[]
for(let half=0;half<2;half++)for(let b=0;b<12;b++)for(let race=0;race<6;race++){
  const i=72*half+6*b+race
  const sides=2+b%3,mode=(race+Math.floor(b/3))%2?'war':'city'
  const victory=sides===2&&mode==='war'||(race+Math.floor(b/6))%2===0?'eliminate':'leaders'
  const fog=['all','off','all','partial'][(race+Math.floor(b/3)+b%3+2*half)%4]
  const budget=(Math.floor(b/3)+Math.floor(race/2)+b%3+half)%4
  const cap=[null,{actions:2,trade:1},null,{actions:1+(race+b)%3,trade:1+race%2}][budget]
  const cfg={seed:87120000+i,length:1,size:3+(Math.floor(b/6)+race+half)%2,difficulty:2,race,sides,mode,
    victory,fog,richness:1+(b+race+half)%3,neutral:'off',frontier:'off',buildings:4+(b+2*race)%3,
    ...(mode==='city'?{project:['trade','off','beacon','either'][(Math.floor(b/3)+race*2+b%3)%4]}:{}),
    ...(cap?{townLimits:cap}:{})}
  configs.push(cfg)
}
// A second curriculum varies the turn economy and the changing map
// independently of the original terrain and battle stream.
for(let i=0;i<24;i++){
  const b=Math.floor(i/3),sides=2+i%3,mode=b&1?'city':'war'
  const victory=sides===2&&mode==='war'||b&2?'eliminate':'leaders'
  configs.push({seed:87240000+i,length:1,size:3+((b>>2)^(b&1)),difficulty:2,
    race:(b+i%3*2)%6,sides,mode,victory,richness:1+(b+sides)%3,
    fog:b&4?'all':b&2?'off':'partial',neutral:'random',frontier:'all',
    buildings:4+(i%3),project:mode==='city'?['trade','beacon','either'][b%3]:'off',
    townLimits:{actions:1,trade:1}})
}
const jobs=configs.flatMap(config=>options.map(k=>({config,k})))
const digest=sha([src(file),src(new URL('../games/mistvale/v12-wide.js',file)),
  JSON.stringify([M.v11Model,M.v10Model,M.v12Model])].join('\n'))
function run({config,k}){
  const s=M.createExpedition(config),x=M.v12WideInputs(s),opening=sha(JSON.stringify(s))
  const map=M.mapOf(s),limit=map.limit
  assert.ok(M.v12WideSupported(s)&&M.valid(s))
  const alive=new Set(s.units.filter(u=>!u.side).map(u=>u.id))
  const hash=createHash('sha256'),steps=[]
  let lost=0
  while(s.phase==='playing'){
    const {side,round}=s
    const turn=side?null:M.v12WideOption(s,k)
    let n=0,trades=0,works=0,wind=0,kills=0
    do{
      const a=side?M.ai(s):turn.next(s)
      const events=a&&M.act(s,a)
      assert.ok(events&&++n<=6*s.units.length+150,'Illegal action or loop '+round+'/'+side+' '+JSON.stringify(a))
      hash.update(JSON.stringify([side,round,a])+'\n')
      if(a.op==='sell'||a.op==='buy')trades++
      if(a.op==='build'||a.op==='upgrade'||a.op==='project')works++
      if(a.item==='tailwind'||a.item==='elixir')wind++
      for(const e of events)if(e.kind==='death'){
        if(alive.delete(e.id))lost++
        else kills++
      }
      for(const u of s.units)if(!u.side)alive.add(u.id)
    }while(s.phase==='playing'&&s.side===side&&s.round===round)
    if(!side)steps.push([round,n,trades,works,wind,kills,lost])
    assert.ok(M.valid(s))
  }
  const lord=s.units.find(u=>!u.side&&u.type==='leader')
  const won=s.phase==='won',hp=lord?.hp??0,maxHP=lord?M.stats(lord).hp:0
  const decisive=won&&s.round*5<=2*limit&&lost<=1&&hp*4>=maxHP*3
  return {config,k,x,opening,limit,won,decisive,reason:s.reason,rounds:s.round,
    lost,hp,maxHP,steps,ordersSHA256:hash.digest('hex')}
}
const data=await batch(file,digest,jobs,run,process.argv[2])
if(data){
  assert.equal(new Set(data.map(r=>r.opening)).size,configs.length)
  const body=data.map(r=>JSON.stringify(r)+'\n').join('')
  output(new URL('games.jsonl',dir),body)
  const stats=options.map(k=>{
    const b=data.filter(r=>r.k===k)
    return {k,wins:b.filter(r=>r.won).length,decisive:b.filter(r=>r.decisive).length,
      losses:b.reduce((n,r)=>n+r.lost,0),rounds:b.reduce((n,r)=>n+r.rounds,0)}
  })
  console.log(stats)
  output(new URL('games.json',dir),JSON.stringify({digest,sha256:sha(body),maps:configs.length,stats},null,2)+'\n')
}
