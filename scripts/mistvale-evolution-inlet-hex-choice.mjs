// Calibration chooses a frozen pair of live and offline controllers.
// Main inputs here are archived SEARCH outcomes on identical boards.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {readModel} from './mistvale-evolution-inlet-purse-frozen.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {prepare,forward,play,arms} from './mistvale-evolution-inlet-hex-net.mjs'
export const samples=join(home,'hex-data','41cd8a8f3dc9c18cf02967a384bb614e66c10bef1f41a2cc12e90d6d64247170')
const source=join(home,'hex-fit','9b527ef8cd4e381c26a552080e5d4453c5ad1540f80d30f1e195547abaf9c10b','full')
const sha=s=>createHash('sha256').update(s).digest('hex')
const script=f=>readFileSync(new URL(f,import.meta.url),'utf8').replaceAll('\r\n','\n')
const revision=digest(['choice','input','net','plane'].map(t=>script('./mistvale-evolution-inlet-hex-'+t+'.mjs')))
export const root=join(home,'hex-choice',revision)
const eq=assert.deepEqual
const kinds=['table','hex'],epochs=[3,6,12],phases=['start','draft']
const raw=(d,k)=>readFileSync(join(d,k+'.json'),'utf8').trimEnd()
export function loadPage(index){
  const b=gunzipSync(readFileSync(join(samples,'batch-'+index+'.json.gz')))
  eq(get(samples,'summary').pages[index-184],sha(b))
  const data=JSON.parse(b)
  eq(data.index,index)
  for(const t of data.rows)for(const k of phases){
    const v=t[k]
    if(v)v.board.values=new Int8Array(Buffer.from(v.board.values,'base64'))
  }
  return data.rows
}
export function models(){
  const s=get(source,'plan'),r=get(source,'summary'),data=get(samples,'summary')
  eq([s.split,s.train,s.arms,s.source,s.pages,s.revision,r.plan,r.finished],
    ['search',1224,arms,data.plan,data.pages,sha(script('./mistvale_hex_learn.py')),sha(raw(source,'plan')),true])
  const all={},checks=loadPage(184)
  let maxError=0,n=0
  for(const kind of kinds)for(const ep of epochs){
    const m=all[kind+ep]={}
    for(const phase of phases){
      m[phase]=s.seeds.map(seed=>{
        const name=[phase,kind,seed].join('-'),key=name+'-'+ep
        const receipt=get(source,name+'-done')
        eq([receipt.plan,receipt.hashes[key],receipt.hashes[key+'-sample']],
          [r.plan,sha(raw(source,key)),sha(raw(source,key+'-sample'))])
        const model=get(source,key)
        for(const [i,seat,expected] of get(source,key+'-sample')){
          const v=checks.find(t=>t.i===i&&t.seat===seat)[phase]
          const pred=forward(model,v.x,model.G?prepare(v.board):null)
          maxError=Math.max(maxError,...pred.map((x,j)=>Math.abs(x-expected[j])))
          n++
        }
        return model
      })
    }
  }
  assert.ok(maxError<.0001)
  return {all,n,maxError,source:r.plan}
}
function infer(t,all){
  const predictions={}
  for(const name of Object.keys(all))predictions[name]={}
  for(const phase of phases){
    if(!t[phase])continue
    const {board,x}=t[phase],g=prepare(board)
    for(const [name,m] of Object.entries(all)){
      const out=new Array(13).fill(0)
      for(const model of m[phase]){
        const y=forward(model,x,g)
        for(let j=0;j<y.length;j++)out[j]+=y[j]/m[phase].length
      }
      predictions[name][phase]=out
    }
  }
  const {index,i,seat,players,purse,rule,results}=t
  return {index,i,seat,players,purse,rule,results,predictions}
}
const chosen=(q,t)=>{
  if(q.mode==='base')return 'base'
  if(q.mode==='purse')return t.purse
  const v=t.predictions[q.name]
  return play(q,v.start,()=>v.draft,t.purse)
}
function metric(rows,q){
  const s={n:rows.length,wins:0,timeout:0,won:0,lost:0,overPurse:0,underPurse:0,orders:0,
    rounds:0,losses:0,value:0,arms:[0,0,0,0,0],players:[0,0,0]}
  for(const t of rows){
    const a=chosen(q,t),b=t.results.base,p=t.results[t.purse],y=t.results[a]
    s.arms[arms.indexOf(a)]++
    s.wins+=+y.win;s.timeout+=+y.timeout;s.players[t.players-2]+=+y.win
    s.won+=+(y.win&&!b.win);s.lost+=+(b.win&&!y.win)
    s.overPurse+=+(y.win&&!p.win);s.underPurse+=+(!y.win&&p.win)
    s.orders+=+(y.hash!==b.hash)
    if(y.win){s.rounds+=y.rounds;s.losses+=y.losses}
    s.value+=3/t.players*(+y.win-.18*y.timeout)
  }
  s.value=+s.value.toFixed(6)
  return s
}
const logistic=z=>1/(1+Math.exp(-z))
export function order(q,v){
  if(q.fixed)return q.fixed
  const scores=arms.slice(1).map((a,j)=>{
    const z=j>=2&&v.draft?v.draft:v.start
    const value=logistic(z[5+j])+q.mix*z[j]
    return {a,value}
  })
  return scores.sort((a,b)=>b.value-a.value).slice(0,2).map(t=>t.a)
}
function search(rows,q){
  const m={rescued:0,polished:0,tries:0,hit:0,spent:0,duplicate:0,possible:0,capped:0,budget:0}
  for(const t of rows){
    const b=t.results.base,seen=new Set([b.hash])
    m.possible+=+arms.slice(1).some(a=>improves(b,t.results[a]))
    const cap=2*b.actions
    m.budget+=cap
    let cost=0
    for(const a of order(q,t.predictions[q.name])){
      const y=t.results[a]
      m.duplicate+=+seen.has(y.hash);seen.add(y.hash)
      m.tries++;m.spent+=y.actions;cost+=y.actions
      if(improves(b,y)){
        m[b.win?'polished':'rescued']++;m.hit++;m.capped+=+(cost<=cap)
        break
      }
    }
  }
  return m
}
function select(rows,kind){
  const choices=[],searches=[]
  for(const ep of epochs){
    const name=kind+ep
    for(const mode of ['commit','paired','draft','retain'])for(const margin of [.02,.08]){
      const q={name,mode,margin}
      choices.push({q,m:metric(rows,q)})
    }
    for(const mix of [0,.25,1]){
      const q={name,mix}
      searches.push({q,m:search(rows,q)})
    }
  }
  const reference=metric(rows,{mode:'purse'})
  const rating=m=>m.value-.25*Math.max(0,m.timeout-reference.timeout)
  choices.sort((a,b)=>rating(b.m)-rating(a.m)||a.m.orders-b.m.orders)
  searches.sort((a,b)=>b.m.capped-a.m.capped||b.m.hit-a.m.hit||a.m.spent-b.m.spent)
  return {live:choices[0].q,offline:searches[0].q,choices,searches}
}
function options(rows,selected){
  const live={base:{mode:'base'},purse:{mode:'purse'}},offline={fixed:selected.fixed}
  for(const k of kinds){live[k]=selected[k].live;offline[k]=selected[k].offline}
  const report=(q,f)=>Object.fromEntries(Object.entries(q).map(([k,v])=>[k,f(rows,v)]))
  return {live:report(live,metric),offline:report(offline,search)}
}
export function run(verify){
  const {source,all,n,maxError}=models(),purse=readModel()
  const spec={split:'search',usage:'retrospective',revision,source,parity:{n,maxError},purse:digest(purse),models:digest(all),
    policy:'equal map weights, duration risk and positive cost for excess timeouts',
    search:'two tries per seat, cumulative cap twice the original command count, stop at first strict gain'}
  console.log(root,spec.parity)
  save(root,'plan',spec,verify)
  const block=(a,b)=>Array.from({length:b-a+1},(_,j)=>loadPage(j+a).map(t=>infer(t,all))).flat()
  const cal=block(201,204)
  const fixed=arms.slice(1).flatMap(a=>arms.slice(1).filter(b=>b!==a).map(b=>({fixed:[a,b]})))
  const pairs=fixed.map(q=>({q,m:search(cal,q)})).sort((a,b)=>b.m.capped-a.m.capped||b.m.hit-a.m.hit||a.m.spent-b.m.spent)
  const selected={plan:digest(spec),fixed:pairs[0].q,pairs,table:select(cal,'table'),hex:select(cal,'hex')}
  save(root,'cal',cal,verify)
  const ticket={cal:digest(cal),selected,stats:options(cal,selected)}
  save(root,'ticket',ticket,verify)
  for(const k of kinds){
    const {live,offline}=selected[k]
    save(root,k,{choice:live,...all[live.name],purse},verify)
    save(root,k+'-search',{choice:offline,...all[offline.name]},verify)
  }
  const test=block(205,210),stats=options(test,selected)
  eq([new Set(test.map(t=>t.i)).size,test.length],[144,432])
  save(root,'test',test,verify)
  const summary={ticket:digest(ticket),test:digest(test),stats,
    byPlayers:[2,3,4].map(p=>options(test.filter(t=>t.players===p),selected))}
  save(root,'summary',summary,verify)
  console.log(JSON.stringify({choices:kinds.map(k=>[selected[k].live,selected[k].offline]),stats}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
