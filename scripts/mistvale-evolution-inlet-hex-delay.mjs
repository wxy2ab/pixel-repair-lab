// Only the first two target columns changed. Keep draft weights, the
// live margin and the reference network exactly as selected earlier.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as panel,loadPage} from './mistvale-evolution-inlet-hex-choice.mjs'
import {scores,play,arms} from './mistvale-evolution-inlet-hex-net.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
const sha=s=>createHash('sha256').update(s).digest('hex')
const source=name=>readFileSync(new URL(name,import.meta.url),'utf8').replaceAll('\r\n','\n')
const folder=join(home,'hex-wait',sha(source('mistvale_hex_wait.py')))
const revision=digest(['mistvale_hex_wait.py','mistvale-evolution-inlet-hex-delay.mjs',
  'mistvale-evolution-inlet-hex-review.mjs','mistvale-evolution-inlet-hex-net.mjs'].map(source))
export const root=join(home,'hex-delay',revision)
const eq=assert.deepEqual
const raw=k=>sha(readFileSync(join(folder,k+'.json'),'utf8').trimEnd())
const same=(t,i,s)=>t.i===i&&t.seat===s

export function analyze(rows,kind){
  const s={n:rows.length,possible:0,unsolved:0,recoverable:0,preserved:0,saved:0,lost:0,missed:0,timeout:0,
    earlyOnly:0,lateOnly:0,both:0,chosen:{}}
  for(const t of rows){
    const r=t.results,b=r.base,a=t.routes[kind],v=r[a]
    const early=r.caravan.win||r.foundry.win,late=r.guild.win||r.line.win
    if(!b.win&&(early||late)){
      s.recoverable++
      s[early&&late?'both':early?'earlyOnly':'lateOnly']++
      s[v.win?'saved':'missed']++
    }
    if(b.win)s[v.win?'preserved':'lost']++
    s.timeout+=+v.timeout
    s[b.win||early||late?'possible':'unsolved']++
    const u=s.chosen[a]??={n:0,gain:0,loss:0,timeout:0}
    u.n++;u.gain+=+(!b.win&&v.win);u.loss+=+(b.win&&!v.win);u.timeout+=+v.timeout
  }
  eq(s.n,s.unsolved+s.missed+s.saved+s.preserved+s.lost)
  return s
}
export function build(){
  const p=get(folder,'plan'),s=get(folder,'summary'),f=get(panel,'hex'),c=get(panel,'ticket')
  eq([raw('plan'),p.split,p.seeds,p.epoch,p.margin,s.n,f.choice],
    [s.plan,'search',[5287,8117],12,.08,1224,c.selected.hex.live])
  eq(f.choice,{name:'hex12',mode:'commit',margin:.08})
  for(const [k,v] of Object.entries(s.hashes))eq(raw(k),v)
  const seen=new Set(),fold=new Map(p.folds)
  eq(fold.size,408)
  const choices=new Map(get(folder,'choices').map(([i,seat,a])=>[i+'/'+seat,a]))
  for(let j=0;j<3;j++)for(const [i,seat,q] of get(folder,'fold-'+j)){
    const k=i+'/'+seat
    eq([seen.has(k),fold.get(i),choices.get(k)],[false,j,Math.max(q[2],q[3])>p.margin?3+ +(q[3]>q[2]):0])
    seen.add(k)
  }
  eq([seen.size,choices.size],[s.n,s.n])
  const first=loadPage(184)
  let maxError=0
  const start=p.seeds.map(seed=>{
    const key='start-full-'+seed,m=get(folder,key)
    for(const [i,seat,expected] of get(folder,key+'-sample')){
      const v=first.find(t=>same(t,i,seat))
      const out=scores([m],v.start)
      maxError=Math.max(maxError,...expected.map((x,j)=>Math.abs(x-out[j])))
    }
    return m
  })
  assert.ok(maxError<.0001)
  return {choice:f.choice,start,draft:f.draft,maxError}
}
export function run(verify=false){
  const f=build(),s=get(panel,'summary'),c=get(panel,'ticket')
  eq(digest(c),s.ticket)
  const plan={revision,split:'search',usage:'retrospective',summary:digest(s),model:digest(f),
    primary:'delay vs hex, equal 0.08 margin and 12 epochs',reference:'V13.12'}
  save(root,'plan',plan,verify)
  save(root,'model',f,verify)
  const meta={plan:digest(plan),maxError:f.maxError}
  for(const [k,lo,hi] of [['cal',201,204],['test',205,210]]){
    const archive=get(panel,k),rows=[]
    eq(digest(archive),k==='cal'?c.cal:s.test)
    for(let j=lo;j<=hi;j++)for(const t of loadPage(j)){
      const {i,seat,results}=t,r=archive[rows.length]
      eq([r.i,r.seat,r.results],[i,seat,results])
      const {start,draft}=r.predictions.hex12
      const hex=play(f.choice,start,()=>draft),logits=scores(f.start,t.start)
      const delay=play(f.choice,logits,()=>draft)
      assert.ok(arms.includes(delay))
      rows.push({i,seat,results,routes:{base:'base',hex,delay},logits})
    }
    const vsBase=compare(rows,'delay','base'),vsHex=compare(rows,'delay','hex')
    eq(vsHex.all.b,(k==='cal'?c:s).stats.live.hex.wins)
    save(root,k,rows,verify)
    meta[k]={key:digest(rows),vsBase,vsHex,hex:analyze(rows,'hex'),delay:analyze(rows,'delay')}
  }
  save(root,'summary',meta,verify)
  console.log(root,JSON.stringify({error:f.maxError,cal:meta.cal.vsHex.all,paired:meta.test.vsHex.all,
    base:meta.test.vsBase.all,hex:meta.test.hex,delay:meta.test.delay}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
