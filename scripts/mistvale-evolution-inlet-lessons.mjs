// Incremental, immutable training index. Raw records are never rewritten.
// Matched games, selected victories and retries keep separate populations.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'

const base=fileURLToPath(new URL('../training/mistvale/evolution/inlet/',import.meta.url))
const sources={
  polish:'d6b69ef6a1f8d20af811fb266b263464d81623a2656a0c604edb4de5c0937f66',
  revisit:'5711d081502e289a87610b7336a500de19d56aaf9d49428f02051086d631162e',
  variety:'07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc',
  gap:'3ec8cb971de9e601d9923b4edeb9798342faf038cbbcce3f99fe8f3628f17c02'
}
const hash=s=>createHash('sha256').update(s).digest('hex')
const digest=x=>hash(JSON.stringify(x))
const read=(d,k)=>JSON.parse(readFileSync(join(d,k+'.json')))
export const revision=hash(readFileSync(new URL(import.meta.url)))
const home=join(base,'lessons',revision)
function publish(file,obj,verify){
  if(verify||existsSync(file))assert.equal(digest(JSON.parse(readFileSync(file))),digest(obj))
  else{
    mkdirSync(dirname(file),{recursive:true})
    const tmp=file+'.'+process.pid+'.tmp'
    writeFileSync(tmp,JSON.stringify(obj)+'\n',{flag:'wx'})
    renameSync(tmp,file)
  }
}
export function actual(edits,commands,trace,seat){
  const tagged=commands.filter(c=>['command/polish','command/revisit'].includes(c.stage))
  for(const c of tagged)assert.deepEqual(trace[c.offset],[seat,c.round,c.action])
  return edits.map(e=>({...e,commands:tagged.filter(c=>c.round===e.round&&c.why===e.method).map(c=>c.offset)}))
}
export function unique(seen,i,seat,y){
  const k=i+'/'+seat+'/'+y.hash
  if(seen.has(k))return 0
  seen.add(k)
  return 1
}
function reward(a,b){
  return b.win&&(!a.win||(b.rounds<=a.rounds&&b.losses<=a.losses&&(b.rounds<a.rounds||b.losses<a.losses)))
}
function trial(d,{i,seat,label,link,y,edits=[],original=false},seen){
  const file=[i,original?'all':seat,label].join('-')+'.json.gz'
  const {one,request,receipt,link:stored}=JSON.parse(gunzipSync(readFileSync(join(d,'games',file))))
  const {trace,result,hash:h}=one.data
  assert.deepEqual([digest([request,one,receipt]),stored,receipt.hash,h,receipt.n,receipt.repairs,one.data.repairs],
    [link,link,y.hash,y.hash,trace.length,0,[]])
  assert.equal(hash(trace.map(a=>JSON.stringify(a)+'\n').join('')),h)
  assert.deepEqual([result.winner===seat,result.losses[seat],result.rounds,trace.length],[y.win,y.losses,y.rounds,y.actions])
  const cmd=one.orders[seat]
  for(const c of cmd)assert.deepEqual(trace[c.offset],[seat,c.round,c.action])
  return {i,seat,label,link,y,weight:unique(seen,i,seat,y),
    edits:actual(edits,cmd,trace,seat),commands:cmd.map(t=>t.offset)}
}
function stream(name,verify){
  const source=sources[name],dir=join(base,name,source)
  const polish=name==='polish',revisit=name==='revisit'
  const plan=revisit?null:read(dir,'plan')
  const seen=new Set(),origins=new Map(),improved=new Map()
  if(polish)for(const t of plan.jobs)unique(seen,t.i,t.seat,t.y)
  const stats={closed:0,attempts:0,newTraces:0,newWins:0,accepted:0,improved:0,multiple:0,
    saved:0,faster:0,rescued:0,inactive:0}
  let chain=revisit?source:digest(plan)
  return function more(){
    const pages=[]
    for(;;){
      const id=stats.closed+(revisit?184:1)
      const k=(revisit?'batch-':polish?'visit-':'map-')+id
      if(!existsSync(join(dir,k+'.json')))break
      const stamp=read(dir,k),rows=[]
      if(!revisit)assert.equal(stamp.chain,chain)
      if(polish||revisit){
        const d=polish?join(dir,'g'+stamp.id):join(dir,String(id),stamp.key)
        const t=polish?plan.jobs[stamp.id]:read(d,'row')
        const checks=polish?stamp.labels.map(l=>read(d,l)):t.attempts
        assert.equal(digest(polish?checks:t),stamp.hash)
        if(revisit){
          const p=read(d,'plan')
          assert.deepEqual([digest(p),p.chain,p.split],[stamp.key,chain,'search'])
          unique(seen,t.i,t.seat,t.before)
        }
        const key=polish?stamp.id:id
        let current=origins.get(key)??(polish?t.y:t.before)
        for(const c of checks){
          assert.deepEqual(c.before,current)
          assert.equal(c.accepted,reward(current,c.after))
          const row=trial(d,{...t,...c,y:c.after},seen)
          const active=row.edits.find(e=>e.round===(c.point?.round??c.round))
          const applied=c.method==='ordinary'?!!c.first:!!active?.commands.length
          // An ordinary intervention returns control and issues no special
          // command. Untriggered rules are never positive action labels.
          rows.push({...row,arm:t.arm,from:c.from,before:current,x:c.point?.x??c.x,
            round:active.round,method:c.method,applied,accepted:c.accepted})
          if(c.accepted){
            assert.ok(applied)
            stats.accepted++
            stats.inactive+=row.edits.filter(e=>e.method!=='ordinary'&&!e.commands.length).length
            const count=improved.get(key)??0
            if(!count)stats.improved++
            if(count===1)stats.multiple++
            improved.set(key,count+1)
            if(!current.win)stats.rescued++
            else{
              stats.saved+=current.losses-c.after.losses
              stats.faster+=current.rounds-c.after.rounds
            }
            current=c.after
          }
        }
        origins.set(key,current)
      }else{
        const d=join(dir,String(stamp.i)),p=read(d,'plan'),tests=read(d,'rows')
        assert.deepEqual([digest(p),p.split,digest(tests),p.chain],[stamp.key,'search',stamp.hash,chain])
        assert.deepEqual(tests.map(t=>t.seat),p.map.seats)
        for(const t of tests)for(const [label,y] of Object.entries(t.results)){
          const r=trial(d,{i:stamp.i,seat:t.seat,label,link:t.links[label],original:label==='base',y},seen)
          rows.push({...r,x:p.model.x,player:p.model.player,arm:label,contact:t.turns?.[label]??null})
        }
      }
      stats.closed++
      stats.attempts+=rows.length
      stats.newTraces+=rows.filter(t=>t.weight).length
      stats.newWins+=rows.filter(t=>t.weight&&t.y.win).length
      chain=digest(stamp)
      const page={name,source,k,split:'search',chain,stats:{...stats},rows}
      publish(join(home,name,k+'.json'),page,verify)
      pages.push(k)
    }
    return {pages,stats}
  }
}
export async function run(mode){
  assert.ok(['run','follow','verify'].includes(mode))
  const inputs=Object.keys(sources).map(k=>[k,stream(k,mode==='verify')])
  console.log(JSON.stringify({revision,mode}))
  let first=true
  do{
    const totals={}
    for(const [k,read] of inputs){
      const {stats,pages}=read()
      totals[k]=stats
      if(first||pages.length)console.log(JSON.stringify({k,...stats}))
    }
    first=false
    if(mode!=='follow')break
    if(!Object.entries(sources).some(([k,s])=>existsSync(join(base,k,s,'trainer.pid'))))break
    await wait(30000)
  }while(true)
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,'')??'run')
