// Fit terminal Monte Carlo option values and one-reply casualty risk.
// No archived regression, specialty or fresh test outcome enters either fit.
import {M,dir} from './mistvale-v10-lessons.mjs'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const write=process.argv.includes('--write')
assert.ok(write!==process.argv.includes('--verify'))
const sha=text=>createHash('sha256').update(text).digest('hex')
const read=url=>readFileSync(url,'utf8').replaceAll('\r\n','\n')
const provenance={}
function samples(name){
  const text=read(new URL(name+'.jsonl',dir))
  provenance[name]=sha(text)
  const rows=text.trim().split('\n').map(JSON.parse)
  for(const r of rows){
    assert.ok(r.i>=12000&&r.i<14548)
    assert.deepEqual(r.decisive,r.won&&r.rounds*5<=2*r.limit&&r.losses<=1&&r.max>0&&4*r.hp>=3*r.max)
    assert.equal(r.log.length,r.rounds)
  }
  return rows
}
const sum=(a,f)=>a.reduce((n,x,i)=>n+f(x,i),0)
const mean=(a,f)=>sum(a,f)/a.length
const rnd=n=>Math.round(n*1e6)/1e6
const riskRows=samples('sentry')
const width=21
function treeFit(rows){
  // Newton updates to the log odds. Bounded depth and a leaf prior
  // prevent a few exposed command turns from determining an entire split.
  const y=r=>r[width],rate=mean(rows,y)
  const bias=rnd(Math.log(rate/(1-rate))),trees=[]
  const scores=rows.map(()=>bias)
  const thresholds=Array.from({length:width},(_,i)=>[...new Set(rows.map(r=>r[i]))].sort((a,b)=>a-b).slice(1))
  for(let step=0;step<32;step++){
    const p=scores.map(a=>1/(1+Math.exp(-a)))
    const g=p.map((v,i)=>y(rows[i])-v),h=p.map(v=>v*(1-v))
    const gain=(a,b)=>a*a/(b+3)
    function grow(ids,depth){
      const G=sum(ids,i=>g[i]),H=sum(ids,i=>h[i])
      let best=0.25,key,split
      if(depth&&ids.length>=60){
        for(let j=0;j<width;j++){
          const counts=new Map()
          for(const i of ids){
            const v=rows[i][j]
            let bin=counts.get(v)
            if(!bin)counts.set(v,bin=[0,0,0])
            bin[0]++
            bin[1]+=g[i]
            bin[2]+=h[i]
          }
          let n=ids.length,a=G,b=H
          for(let k=thresholds[j].length-1;k>=0;k--){
            const t=thresholds[j][k],bin=counts.get(t)
            if(!bin)continue
            n-=bin[0];a-=bin[1];b-=bin[2]
            if(n<30||ids.length-n<30)continue
            const value=gain(a,b)+gain(G-a,H-b)-gain(G,H)
            if(value>best){key=j;split=t;best=value}
          }
        }
      }
      if(key===undefined){
        const weight=rnd(.19*Math.max(-2,Math.min(2,G/(H+3))))
        for(const i of ids)scores[i]+=weight
        return weight
      }
      const left=[],right=[]
      for(const i of ids)(rows[i][key]<split?left:right).push(i)
      return [key,split,grow(left,depth-1),grow(right,depth-1)]
    }
    trees.push(grow(rows.map((_,i)=>i),3))
  }
  return {bias,trees}
}
const fit=riskRows.filter(r=>r.i<13000).flatMap(r=>r.exposure)
const check=riskRows.filter(r=>r.i>=13000).flatMap(r=>r.exposure)
assert.equal(riskRows.length,108)
for(const r of [...fit,...check])assert.ok(r.length===width+1&&r.every(Number.isFinite))
const risk=treeFit(fit)
function scoreRisk(rows){
  const y=r=>r[width],p=r=>M.v10Risk(r,risk),base=mean(fit,y)
  return {units:rows.length,deaths:sum(rows,y),flatBrier:rnd(mean(rows,r=>(base-y(r))**2)),
    brier:rnd(mean(rows,r=>(p(r)-y(r))**2)),
    bins:[0,.05,.15,.3,.5].map((lo,i)=>{
      const part=rows.filter(r=>p(r)>=lo&&p(r)<[.05,.15,.3,.5,1][i])
      return {lo,count:part.length,deaths:sum(part,y),predicted:rnd(sum(part,p))}
    })}
}
const rows=[...samples('capped'),...samples('supply')]
const groups=new Map()
for(const r of rows){
  if(!groups.has(r.i))groups.set(r.i,[])
  const g=groups.get(r.i)
  if(g.length){
    assert.deepEqual(g[0].x,r.x)
    assert.equal(g[0].opening,r.opening)
  }
  g.push(r)
}
const boards=[...groups.values()]
assert.equal(boards.length,60)
for(const g of boards)assert.deepEqual(g.map(r=>r.k),[0,1,2,3,4,5,6])
const reward=r=>r.won?1+Number(r.decisive)*.62-.35*r.rounds/r.limit-.45*Math.min(1,r.losses/55): -2
// Center each training board before regression to learn the advantage over
// the other options on exactly the same terrain and combat seed.
function fitQ(boards){
  const p=M.v10Inputs(boards[0][0].x).length,n=7
  const matrix=Array.from({length:p},(_,i)=>Array.from({length:p+n},(_,j)=>+(i===j)*(i===0?2:12)))
  for(const g of boards){
    const x=M.v10Inputs(g[0].x),base=mean(g,reward),z=x.concat(g.map(r=>reward(r)-base))
    for(let i=0;i<p;i++)for(let j=0;j<z.length;j++)matrix[i][j]+=x[i]*z[j]
  }
  for(let i=0;i<p;i++){
    const scale=matrix[i][i]
    for(let j=i;j<p+n;j++)matrix[i][j]/=scale
    for(let k=0;k<p;k++)if(k!==i){
      const mult=matrix[k][i]
      for(let j=i;j<p+n;j++)matrix[k][j]-=mult*matrix[i][j]
    }
  }
  return boards[0].map((_,k)=>matrix.map(r=>rnd(r[p+k])))
}
const advantages=fitQ(boards)
function totals(rows){
  return {games:rows.length,wins:sum(rows,r=>+r.won),decisive:sum(rows,r=>+r.decisive),
    losses:sum(rows,r=>r.losses),rounds:sum(rows,r=>r.rounds)}
}
// Refit the two most constrained openings independently. Four cells
// per roster, each with six paired starts and equal income coverage.
const contact=samples('contact')
const coastal=[...samples('coast'),...contact.filter(r=>r.i>=14500)]
const highland=samples('highland')
function localQ(rows,options){
  return [0,1,2,3].map(cell=>{
    const group=rows.filter(r=>r.x[5]*2+r.x[3]===cell)
    const openings=group.filter(r=>r.k===options[0]).map(r=>r.opening)
    assert.equal(new Set(openings).size,6)
    return options.map(k=>{
      const part=group.filter(r=>r.k===k)
      assert.deepEqual(part.map(r=>r.opening),openings)
      return {k,wins:sum(part,r=>+r.won),q:rnd(mean(part,reward))}
    })
  })
}
const local={coast:localQ(coastal,[1,3,4,5,8,9]),highland:localQ(highland,[0,1,4,6])}
const model={version:10,advantages,risk,local}
const {wide10}=await import('./mistvale-v10-drills.mjs')
const all=[...rows,...coastal,...highland,...contact.filter(r=>r.i<14500)]
const chosen=[...Map.groupBy(all,r=>r.i)].map(([i,g])=>{
  const {s}=wide10(i),k=M.v10Opening(s,model)
  const row=g.find(r=>r.k===k)
  assert.ok(row&&row.opening===sha(JSON.stringify(s)))
  return row
})
const report={provenance,sha256:sha(JSON.stringify(model)),training:scoreRisk(fit),validation:scoreRisk(check),
  limited:boards[0].map((_,i)=>totals(boards.map(g=>g[i]))),
  optionFit:totals(boards.map(g=>g[M.v10Choice(g[0].x,model)])),
  coastalOptions:[1,3,4,5,8,9].map(k=>totals(coastal.filter(r=>r.k===k))),
  highlandOptions:[0,1,4,6].map(k=>totals(highland.filter(r=>r.k===k))),
  selected:totals(chosen),selectedOptions:chosen.map(r=>[r.i,r.k]),
  options:boards.map(g=>[g[0].i,M.v10Choice(g[0].x,model)])}
function save(url,text){
  if(write)writeFileSync(url,text)
  else assert.equal(read(url),text)
}
save(new URL('../games/mistvale/v10-weights.js',import.meta.url),'// Generated by scripts/train-mistvale-v10.mjs\n;globalThis.MV.v10Model='+JSON.stringify(model)+'\n')
save(new URL('fit.json',dir),JSON.stringify(report,null,2)+'\n')
console.log(JSON.stringify({...report,options:undefined,selectedOptions:undefined,provenance:undefined,training:undefined}))
