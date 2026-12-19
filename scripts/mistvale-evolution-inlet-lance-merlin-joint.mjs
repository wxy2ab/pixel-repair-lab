// Probability tree. First predict how the unit uses the rest of this
// turn. The later hazards are conditional on earlier, disjoint events.
export const labels=['incoming','fire','fall','lost3','contact3','contact5','ambushed','fire3',
  'stationary','later','repeat']
export const size=13
export function pass(net,x,z=new Float64Array(net.h),p=new Float64Array(size)){
  const {w,n,h}=net
  if(x.length!==n||w.length!==n*h+size*(h+1))throw Error('Wrong joint model dimensions')
  let j=0
  for(let k=0;k<h;k++){
    let v=0
    for(let i=0;i<n;i++)v+=x[i]*w[j++]
    z[k]=v<0?.08*v:v
  }
  for(let k=0;k<size;k++){
    let v=w[j++]
    for(let i=0;i<h;i++)v+=z[i]*w[j++]
    p[k]=v
  }
  // Categories 0..4 cover all same-turn movement and attack paths.
  // Categories 5..7 are removal before the next cycle, later, or neither.
  for(let start=0;start<8;start+=5){
    const end=start?8:5
    let m=-Infinity,sum=0
    for(let k=start;k<end;k++)m=Math.max(m,p[k])
    for(let k=start;k<end;k++){p[k]=Math.exp(p[k]-m);sum+=p[k]}
    for(let k=start;k<end;k++)p[k]/=sum
  }
  for(let k=8;k<size;k++)p[k]=1/(1+Math.exp(-Math.max(-32,Math.min(32,p[k]))))
  return p
}
export function combine(p){
  const stationary=p[1]+p[3],later=p[4],repeat=p[2]+p[3]+p[4]
  const fire=stationary+later,ambushed=(1-fire)*p[8],incoming=ambushed+fire*p[9]
  const one=fire+ambushed,three=one+(1-one)*p[10],five=three+(1-three)*p[11]
  return [incoming,fire,p[5],p[5]+p[6],three,five,ambushed,fire+(three-fire)*p[12],
    stationary,later,repeat]
}
export function predict(net,x){
  const v=combine(pass(net,x))
  if(!v.every(y=>Number.isFinite(y)&&y>=-1e-10&&y<=1+1e-10))throw Error('Invalid joint forecast')
  return Object.fromEntries(labels.map((k,i)=>[k,Math.max(0,Math.min(1,v[i]))]))
}
