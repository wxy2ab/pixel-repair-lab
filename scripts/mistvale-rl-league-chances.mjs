// The value network of the playouts in the language of the browser: every
// seat's chance to win, from one board record of mistvale-rl-league-ledger.mjs.
//
// A port of design() and chances() in mistvale_rl_league_value.py. The weights
// are written by `mistvale_rl_league_player.py value`, together with the names
// of the inputs. reader() refuses a file whose inputs are not the ones that it
// computes, and round 6 compares the two languages on recorded boards before
// any playout relies on this port.
import assert from 'node:assert/strict'
import {boardFields,seatFields,G,F} from './mistvale-rl-league-ledger.mjs'

export const SEATS=4
// The same constants as in the Python module.
const logs=new Set(['leaderHp','leaderMax','hp','maxHp','power','volley','gold','income','wood','stone','metal','gem',
  'crystal','danger','guard','strike','goalHp'])
const shares=['units','hp','power','volley','gold','income','villages','sources','buildings','leaderHp','heroes']
const FAR=30
const at=Object.fromEntries([...boardFields.map((k,i)=>[k,i]),...seatFields.map((k,i)=>['seat/'+k,i])])
const read=seatFields.map((k,i)=>[k,i]).filter(([k])=>k!=='alive'&&k!=='race')
const settings=['left','late','living','city','eliminate','fogAll','fogSome','size','richness','actions',
  'players/2','players/3','players/4','phase/0','phase/1','phase/2','phase/3']
export const inputNames=Object.freeze([...read.map(([k])=>k),...shares.flatMap(k=>['share/'+k,'lead/'+k]),
  ...Array.from({length:6},(_,r)=>'race/'+r),...settings])
export const nobodyNames=Object.freeze([...settings,'topPower','last'])

// The inputs of one record: a list per living seat, null for the others, and the list for `nobody`.
export function inputs(row){
  const n=(row.length-G)/F
  assert.ok(Number.isInteger(n)&&n>=2&&n<=SEATS,'Invalid board record')
  const b=k=>row[at[k]],s=(seat,k)=>row[G+seat*F+at['seat/'+k]]
  const seats=Array.from({length:n},(_,i)=>i),alive=seats.map(i=>s(i,'alive')>0)
  const own=k=>seats.map(i=>alive[i]?s(i,k):0)
  const setting=[Math.min(b('left'),40)/40,b('round')/Math.max(b('limit'),1),b('living')/SEATS,b('city'),b('eliminate'),
    b('fogAll'),b('fogSome'),b('size')/4,b('richness')/3,b('actions')/4,
    ...[2,3,4].map(k=>+(b('players')===k)),...[0,1,2,3].map(k=>+(b('phase')===k))]
  const relative=shares.map(k=>{
    // Four seats as in Python, those that do not exist hold nothing. A tie at the top goes to the first seat.
    const x=[...own(k),0,0].slice(0,SEATS),sum=Math.max(x.reduce((a,y)=>a+y,0),1e-6)
    const top=Math.max(...x),first=x.indexOf(top),second=Math.max(...x.filter((_,i)=>i!==first))
    return x.map((y,i)=>[y/sum,Math.log1p(y)-Math.log1p(i===first?second:top)])
  })
  const power=own('power')
  return {
    seats:seats.map(i=>!alive[i]?null:[
      ...read.map(([k,j])=>{
        const x=row[G+i*F+j]
        return logs.has(k)?Math.log1p(x):k.endsWith('Near')?Math.min(x,FAR):x
      }),
      ...relative.flatMap(r=>r[i]),
      ...[0,1,2,3,4,5].map(r=>+(s(i,'race')===r)),
      ...setting]),
    nobody:[...setting,Math.max(...power,0)/Math.max(power.reduce((a,x)=>a+x,0),1e-6),1/Math.max(b('left'),1)]
  }
}

const dot=(a,b)=>{let t=0;for(let i=0;i<a.length;i++)t+=a[i]*b[i];return t}
// A column that never changed in the training rows has spread 0 and stays at zero, as in standardized().
const scale=(x,mean,sd)=>x.map((v,i)=>sd[i]>1e-6?(v-mean[i])/sd[i]:0)

// One member of the network: scores of the seats, a softmax over the living ones and `nobody`.
function member(p,x,c){
  const z=x.map(v=>{
    if(!v)return -Infinity
    let t=dot(v,p.u)
    if(p.W)for(let h=0;h<p.w.length;h++){
      let a=p.b[h]
      for(let i=0;i<v.length;i++)a+=v[i]*p.W[i][h]
      t+=Math.tanh(a)*p.w[h]
    }
    return t
  })
  z.push(dot(c,p.c)+p.d)
  const top=Math.max(...z),q=z.map(t=>Math.exp(t-top)),sum=q.reduce((a,t)=>a+t,0)
  return q.map(t=>t/sum)
}

// `file` is the parsed network. Returns a function from a board record to the chances of the seats, with the
// chance that nobody wins at the end.
export function reader(file){
  const plain=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
  assert.ok(plain(file.board,boardFields)&&plain(file.seat,seatFields),'The network reads another board record')
  assert.ok(plain(file.names,inputNames)&&plain(file.nobody,nobodyNames),'The network has other inputs')
  assert.ok(file.members.length>0&&[file.mean,file.sd].every(v=>v.length===inputNames.length)&&
    [file.cm,file.cs].every(v=>v.length===nobodyNames.length),'Incomplete network')
  return row=>{
    const {seats,nobody}=inputs(row),x=seats.map(v=>v&&scale(v,file.mean,file.sd)),c=scale(nobody,file.cm,file.cs)
    const all=file.members.map(p=>member(p,x,c))
    return all[0].map((_,i)=>all.reduce((t,q)=>t+q[i],0)/all.length)
  }
}
