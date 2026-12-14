// Incremental normal equations on paired Monte Carlo returns. All inputs
// have already been rounded before persistence, making --refit bit exact.
const round=n=>+n.toFixed(7)
export class Fit {
  constructor({penalty=24,scale=5}={}){
    this.penalty=penalty
    this.scale=scale
    this.count=0
  }
  add([a,b]){
    const [x,qa,,sa]=a,[y,qb,,sb]=b,n=x.length
    if(!this.A){
      this.A=Array.from({length:n},(_,i)=>{
        const row=new Float64Array(n+2)
        row[i]=this.penalty
        return row
      })
      this.mid=new Float64Array(n)
    }
    if(n!==this.A.length||n!==y.length)throw Error('Mismatched duel feature count')
    // Only alternatives separated by at most ten points can trade places
    // under a bounded ±5 correction. Downweight distant alternatives.
    const weight=.35+.65/(1+((sa-sb)/10)**2)
    const response=qa-qb
    const diff=x.map((v,i)=>v-y[i])
    for(let i=0;i<n;i++){
      this.mid[i]+=(x[i]+y[i])/2
      const row=this.A[i],d=weight*diff[i]
      for(let j=0;j<=i;j++)row[j]+=d*diff[j]
      row[n]+=d*response
      row[n+1]+=d*(sa-sb)
    }
    this.count++
  }
  model({scale=this.scale,prior=0}={}){
    if(!this.count)return null
    const A=this.A.map(row=>row.slice()),n=A.length
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)A[i][j]=A[j][i]
    for(let i=0;i<n;i++){
      const d=A[i][i]
      for(let j=i;j<=n+1;j++)A[i][j]/=d
      for(let k=0;k<n;k++)if(k!==i){
        const f=A[k][i]
        for(let j=i;j<=n+1;j++)A[k][j]-=f*A[i][j]
      }
    }
    const weights=A.map(row=>round((row[n]-prior*row[n+1])*scale))
    const bias=-weights.reduce((sum,w,i)=>sum+this.mid[i]*w,0)/this.count
    return {version:2,bias:round(bias),weights}
  }
}

// A correction can only change close decisions. Estimate how much of the
// value is already priced by the hand-written planner. Select calibration on
// every fifth TRAINING seed, then refit the coefficients on the full set.
// All evaluation traces are generated only after freezing this choice.
export class Calibration {
  constructor(){
    this.inner=new Fit()
    this.validation=[]
  }
  add(seed,pair){
    if(seed%5)this.inner.add(pair)
    else if(Math.abs(pair[0][3]-pair[1][3])<=10)this.validation.push(pair)
  }
  select(){
    const results=[]
    if(this.inner.count&&this.validation.length){
      for(const prior of [0,.0125,.025])for(const scale of [5,2.5,10,20]){
        const model=this.inner.model({prior,scale})
        const score=([x,,,base])=>base+5*Math.tanh(x.reduce((y,f,i)=>y+f*model.weights[i],model.bias))
        let flips=0,wins=0,gain=0
        for(const [a,b] of this.validation){
          const swap=Number(score(a)>=score(b))-Number(a[3]>=b[3])
          if(!swap)continue
          flips++
          gain+=swap*(a[1]-b[1])
          wins+=swap*(a[2]-b[2])
        }
        results.push({prior,scale,flips,wins,gain:round(gain)})
      }
    }
    // Wins are the primary objective, with discounted return as extra
    // feedback on lost units and the number of exchanges needed.
    results.sort((a,b)=>(b.wins+b.gain/2)-(a.wins+a.gain/2))
    const {prior=0,scale=5}=results[0]??{}
    return {prior,scale,samples:this.validation.length,results}
  }
}

