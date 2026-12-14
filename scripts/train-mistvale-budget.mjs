// Paired rollouts from identical snapshots. Each seed belongs to just
// one split, regardless of worker count or whether either action wins.
// node scripts/train-mistvale-budget.mjs 6600 4 --write
// node scripts/train-mistvale-budget.mjs --refit --verify
import {fixture,mix} from './mistvale-budget-drills.mjs'
import {writeFileSync,readFileSync,mkdirSync,existsSync,renameSync,unlinkSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {Worker,isMainThread,parentPort} from 'node:worker_threads'

const files=['campaign','units','creatures','abilities','heroes','studies','hero-ai','items','gear-advisor','pack-gear',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories',
  'library','transport','domains','world','fog-chapters','fog','super-invest','super-economy','super-budget']
// Refit and verification use only the archived observations and returns.
if(!isMainThread)for(const file of files)await import('../games/mistvale/'+file+'.js')
const M=globalThis.MV,orders={style:'balanced',heroMode:'assist',focus:0,super:true}

function reward(s){
  if(s.phase==='won')return 1
  if(s.phase==='lost')return -1
  const own=s.units.filter(u=>!u.side),foes=s.units.filter(u=>u.side&&!u.guard)
  const power=army=>army.reduce((n,u)=>n+u.hp*(u.type==='leader'?2:1)+M.stats(u).reach*3,0)
  const progress=M.expeditionProgress(s)
  const output=M.economy.production(s,0),stock=M.ecoStock(s,0)
  // Pay for surviving forces and remaining construction capacity. Marginal
  // production falls off once stores are full. Count actual gold only once.
  let materials=0
  for(const [k,n] of Object.entries(stock)){
    materials+=.35*Math.min(8,n)+Math.min(4,output[k])*(n<6?3:1)
  }
  const cash=Math.min(45,s.gold[0])*.6
  const control=70*progress.current/progress.required
  return .78*Math.tanh((power(own)-power(foes)/(s.gold.length-1)+4*M.income(s,0)+
    materials+cash+control-130)/290)
}
function apply(s,a){
  if(!M.act(s,a))throw Error('Illegal order '+JSON.stringify([s.seed,s.round,a]))
}
const step=s=>M.standardAI(s,s.side?undefined:orders)
const same=(a,b)=>!!b&&['kind','op','type','branch','id','index'].every(k=>a[k]===b[k])
const spending=a=>['economy','domain','hireHero','learn'].includes(a.kind)||
  a.kind==='levelHero'&&a.method!=='xp'||a.kind==='transport'&&a.op!=='launch'
function saving(s,reserve){
  const a=M.standardAI(s,orders,{exclude:spending})
  if(a.kind!=='recruit')return a
  // The live planner can recruit with surplus gold while saving for a
  // building. Charging it the price of all reinforcements biases the pair.
  const budget=s.gold[0]-(reserve?.gold??0)
  const fit=M.superRecruit(s,orders,a,{budget})??
    (M.stats(M.twilightUnit(s,{type:a.type,side:0})).cost<=budget?a:null)
  if(fit&&s.round<M.mapOf(s).limit)return fit
  return M.standardAI(s,orders,{save:true,exclude:b=>spending(b)||b.kind==='recruit'})
}

function episode(index){
  const {s,stage,seed,split,profile,start}=fixture(M,index)
  const id={index,stage,seed,split,profile,start}
  // The sampled entry turn is independent of any reward. Never filter out
  // ties, early victories, defeats, or results which hurt the chosen policy.
  for(let i=0;i<750&&s.phase==='playing'&&s.round<=start+1;i++){
    const a=step(s)
    if(!s.side&&s.round>=start&&M.optionalBudget(s,orders,a)){
      const route=M.superInvestment(s,orders,a)
      if(route?.goal&&!same(a,route.action)&&!(a.op==='train'&&M.townLimits(s).actions&&route.action)){
        const x=M.budgetFeatures(s,a,route)
        if(!x.every(Number.isFinite))throw Error('Nonfinite observation '+index)
        const horizon=2+Number(mix(seed+553)%3===0)
        // Evaluate a single intervention, then use the same continuation
        // controller. A wait order must actually keep its reserved resources
        // through this turn. It may still fight and move as usual.
        function play(first){
          const state=structuredClone(s)
          let buying=first?.op==='buy'
          const ticks=[]
          for(let j=0;j<900;j++){
            const wait=!first&&!state.side&&state.round===s.round
            let cmd
            if(j===0&&first)cmd=first
            else if(wait)cmd=saving(state,route.reserve)
            else if(buying){
              // A prerequisite purchase belongs to the planned building.
              // Finish a legal order or reprice the missing inputs first.
              cmd=M.economy.quote(state,route.goal)?route.goal:
                M.superInvestment(state,orders,route.goal)?.action??step(state)
              buying=cmd.op==='buy'
            }else cmd=step(state)
            const turn=state.round
            apply(state,cmd)
            if(state.phase!=='playing')return {value:reward(state),outcome:state.phase,ticks}
            if(turn===state.round)continue
            const score=reward(state)
            ticks.push(+score.toFixed(7))
            if(ticks.length===horizon){
              const mean=ticks.reduce((t,v)=>t+v,0)/ticks.length
              return {value:+(.6*score+.4*mean).toFixed(7),outcome:state.phase,ticks}
            }
          }
          throw Error('Rollout stalled '+index)
        }
        return {...id,round:s.round,horizon,action:a,goal:route.goal,alternative:route.action,
          x,field:play(a),development:play(route.action)}
      }
    }
    apply(s,a)
  }
  return {...id,skip:s.phase==='playing'?'no-choice':s.phase}
}

const root=new URL('../training/mistvale/budget-v2/',import.meta.url)
const output=new URL('../games/mistvale/budget-weights.js',import.meta.url)
const args=process.argv.slice(2)
const flag=k=>args.includes('--'+k)
const numbers=args.filter(x=>!x.startsWith('--')).map(Number)
const full=6600
const [count=full,workers=4]=numbers
const file=name=>new URL(name,root)
const target=file(count===full?'episodes.jsonl.gz':'sample-'+count+'.jsonl.gz')
const partial=file('partial.jsonl.gz')
// Pilot seeds 0–59 were inspected when developing the reward and are
// permanently excluded. Smoke tests run on a separate index range.
const start=count===full?60:100000
const sha=b=>createHash('sha256').update(b).digest('hex')
function save(url,bytes){
  const tmp=new URL(url.href+'.tmp')
  writeFileSync(tmp,bytes)
  renameSync(tmp,url)
}
function encode(rows){
  return gzipSync(rows.map(r=>JSON.stringify(r)).join('\n')+'\n',{level:9})
}
function decode(bytes){
  return gunzipSync(bytes).toString().trim().split('\n').map(line=>JSON.parse(line))
}
async function collect(){
  mkdirSync(root,{recursive:true})
  const cache=new Map()
  if(flag('resume')&&count===full&&(existsSync(partial)||existsSync(target))){
    const data=readFileSync(existsSync(partial)?partial:target)
    for(const row of decode(data)){
      if(row.v!==2)continue
      if(row.seed!==mix(3010000+row.index))throw Error('Bad seed in checkpoint')
      if(row.index>=start&&row.index<start+count)cache.set(row.index,row)
    }
  }
  const rows=[...cache.values()]
  const todo=Array.from({length:count},(_,i)=>start+i).filter(i=>!cache.has(i))
  let last=rows.length
  const started=Date.now()
  await Promise.all(Array.from({length:workers},()=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url))
    function schedule(){
      worker.postMessage(todo.length?todo.splice(0,10):null)
    }
    worker.on('error',reject)
    worker.on('exit',code=>code?reject(Error('Worker exit '+code)):resolve())
    worker.on('message',batch=>{
      rows.push(...batch)
      if(rows.length>=last+250||rows.length===count){
        console.error(rows.length+'/'+count+' seeds, '+rows.filter(r=>r.x).length+' pairs, '+Math.round((Date.now()-started)/1000)+'s')
        if(count===full&&rows.length<count)save(partial,encode(rows))
        last=rows.length
      }
      schedule()
    })
    schedule()
  })))
  rows.sort((a,b)=>a.index-b.index)
  if(rows.length!==count)throw Error('Incomplete collection')
  const bytes=encode(rows)
  save(target,bytes)
  if(count===full&&existsSync(partial))unlinkSync(partial)
  console.error('Cached '+target.pathname+' '+sha(bytes))
  return bytes
}
const dot=(x,w)=>w.reduce((sum,n,i)=>sum+n*x[i],0)
const avg=x=>x.reduce((sum,n)=>sum+n,0)/x.length
const round=n=>Number(n.toFixed(8))
// Ridge regression of paired return differences. Fit the normalizer on
// training rows alone. A clipped variant controls very noisy terminal swings.
function fit(rows,lambda,clip){
  const d=rows[0].x.length
  const means=Array.from({length:d},(_,i)=>i?avg(rows.map(r=>r.x[i])):0)
  const scales=means.map((m,i)=>Math.max(.2,Math.sqrt(avg(rows.map(r=>(r.x[i]-m)**2)))))
  const a=Array.from({length:d},()=>new Float64Array(d+1))
  for(const r of rows){
    const y=Math.max(-clip,Math.min(clip,r.field.value-r.development.value))
    const x=r.x.map((v,i)=>(v-means[i])/scales[i])
    for(let i=0;i<d;i++){
      if(x[i]===0)continue
      for(let j=0;j<d;j++)a[i][j]+=x[i]*x[j]
      a[i][d]+=x[i]*y
    }
  }
  // The positive penalty yields a nonsingular system even for duplicate
  // features. Leave the constant unpenalized.
  for(let i=1;i<d;i++)a[i][i]+=lambda*rows.length
  for(let i=0;i<d;i++){
    const pivot=a[i][i]
    for(let j=i;j<=d;j++)a[i][j]/=pivot
    for(let k=0;k<d;k++)if(k!==i){
      const scale=a[k][i]
      for(let j=i;j<=d;j++)a[k][j]-=scale*a[i][j]
    }
  }
  const w=a.map((row,i)=>row[d]/scales[i])
  w[0]-=dot(means,w)
  return w
}
function paired(rows,advantage){
  const diffs=rows.map(advantage),n=diffs.length
  const gain=avg(diffs)
  const se=Math.sqrt(avg(diffs.map(v=>(v-gain)**2))/Math.max(1,n-1))
  return {gain:round(gain),se:round(se),interval95:[round(gain-1.96*se),round(gain+1.96*se)]}
}
const value=(r,w)=>(dot(r.x,w)>0?r.field:r.development).value
function report(rows,w,legacy){
  if(!rows.length)return {count:0}
  const delta=fn=>paired(rows,r=>value(r,w)-fn(r))
  const field=r=>r.field.value,development=r=>r.development.value
  return {count:rows.length,mobilize:rows.filter(r=>dot(r.x,w)>0).length,
    different:rows.filter(r=>field(r)!==development(r)).length,
    terminals:rows.reduce((sum,r)=>sum+Number(r.field.outcome!=='playing')+Number(r.development.outcome!=='playing'),0),
    returns:{field:round(avg(rows.map(field))),development:round(avg(rows.map(development))),
      legacy:round(avg(rows.map(r=>value(r,legacy)))),policy:round(avg(rows.map(r=>value(r,w))))},
    versusField:delta(field),versusDevelopment:delta(development),versusLegacy:delta(r=>value(r,legacy))}
}

// Tune on a separate split. Never pass evaluation rows to this function.
// Prefer a conservative switch when its estimated improvement is noisy.
function select(train,validation){
  const choices=[]
  for(const clip of [.12,.4,2])for(const lambda of [.08,.6,4]){
    const w=fit(train,lambda,clip)
    const scale=Math.sqrt(avg(train.map(r=>dot(r.x,w)**2)))
    for(const threshold of [0,.25,.6]){
      const weights=w.map((v,i)=>round(i?v:v-scale*threshold))
      const score=paired(validation,r=>value(r,weights)-r.development.value)
      const other=paired(validation,r=>value(r,weights)-r.field.value)
      const quality=Math.min(score.gain-.5*score.se,other.gain-.5*other.se)
      choices.push({clip,lambda,threshold,margin:round(scale*threshold),quality,weights})
    }
  }
  return choices.sort((a,b)=>b.quality-a.quality)[0]
}

function train(bytes){
  const all=decode(bytes)
  if(all.length!==count)throw Error('Unexpected cache size')
  const rows=all.filter(r=>r.x)
  const features=JSON.parse(readFileSync(file('observations.json'),'utf8')).length
  for(const [i,r] of all.entries()){
    if(r.index!==i+start||r.seed!==mix(3010000+r.index)||r.v!==2)
      throw Error('Unexpected seed or schema at '+i)
    const fold=mix(r.index^0xbadca11)%20
    if(r.split!==(fold<12?'train':fold<15?'validation':'holdout')||
      (r.x&&(r.x.length!==features||!r.x.every(Number.isFinite)||
        !Number.isFinite(r.field.value)||!Number.isFinite(r.development.value))))
      throw Error('Bad pair at '+i)
  }
  const by=k=>rows.filter(r=>r.split===k)
  const train=by('train'),validation=by('validation')
  if(!train.length||!validation.length||!by('holdout').length)throw Error('Empty split')
  const legacy=JSON.parse(readFileSync(file('legacy.json'),'utf8'))
  const {weights,...fit}=select(train,validation)
  const summary={version:2,sha256:sha(bytes),scenarios:count,start,features,
    pairs:rows.length,skipped:count-rows.length,fit,splits:{}}
  for(const split of ['train','validation','holdout']){
    const samples=by(split)
    const total=report(samples,weights,legacy)
    const stage=[0,1,2].map(k=>({stage:k,
      scenarios:all.filter(r=>r.split===split&&r.stage===k).length,
      ...report(samples.filter(r=>r.stage===k),weights,legacy)}))
    summary.splits[split]={...total,stage}
    console.log(split,JSON.stringify(total))
  }
  // One predeclared deployment gate. Never search for another threshold on
  // holdout. Keep the candidate available for independent examination.
  const improves=r=>r.versusField.gain>0&&r.versusDevelopment.gain>0
  const deploy=improves(summary.splits.validation)&&improves(summary.splits.holdout)
  summary.deployed=deploy
  const model={version:2,features,fit,weights}
  console.log(JSON.stringify({fit,features,deploy}))
  const source='// Paired budget model. Reproduce with node scripts/train-mistvale-budget.mjs --refit --verify.\n'+
    ';globalThis.MV.budgetWeights=Object.freeze('+JSON.stringify(weights)+')\n'+
    ';globalThis.MV.budgetEnabled='+deploy+'\n'
  const artifact=(url,text)=>{
    if(flag('verify')&&readFileSync(url,'utf8').replaceAll('\r\n','\n')!==text)
      throw Error('Mismatch '+url.pathname)
    if(flag('write'))save(url,text)
  }
  artifact(file('candidate.json'),JSON.stringify(model,null,2)+'\n')
  artifact(file('metrics.json'),JSON.stringify(summary,null,2)+'\n')
  artifact(output,source)
}
if(!isMainThread){
  parentPort.on('message',job=>{
    if(!job)return parentPort.close()
    parentPort.postMessage(job.map(index=>({...episode(index),v:2})))
  })
}else{
  if(!Number.isInteger(count)||count<30||!Number.isInteger(workers)||workers<1||workers>4)throw Error('Use 30+ episodes and 1–4 workers')
  if((flag('write')||flag('verify'))&&count!==full)throw Error('Only the full curriculum can replace shipped weights')
  const bytes=flag('refit')||flag('verify')?readFileSync(target):await collect()
  if(!flag('collect'))train(bytes)
}
