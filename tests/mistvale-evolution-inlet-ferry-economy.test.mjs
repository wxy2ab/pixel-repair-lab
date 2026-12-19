import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {plans,player,pressure,choose} from '../scripts/mistvale-evolution-inlet-ferry-economy-policy.mjs'

const leader={type:'leader',id:7,side:0,hp:46,x:0,training:{}}
function sample(){
  const M={v4Visible:v=>v,distance:(a,b)=>Math.abs(a.x-b.x),
    stats:u=>({hp:46,reach:2,mp:4,attacks:[{magic:u.type==='mage'}]}),
    usable:()=>false,explored:(s,u)=>!!u.seen,economy:{has:()=>true},
    v11Orders:{craft:(s,type)=>({kind:'economy',op:'craft',type}),
      build:(s,type)=>type==='forge'?{kind:'economy',op:'build',type}:null,
      lesson:(s,u,type)=>({kind:'economy',op:'train',id:u.id,type})},
    ecoStock:()=>({}),townCounts:()=>({actions:0}),townBlocked:()=>false}
  const v={config:{victory:'leaders',get seed(){throw Error('not public')}},
    get rng(){throw Error('not public')},units:[leader],round:6,gold:[20],bag:{},fog:true,commands:[{used:true}]}
  return {M,v}
}
test('pressure excludes unseen, dead and transported units, distinguishes burst from one march',()=>{
  const {M,v}=sample()
  const foe={id:2,side:1,type:'mage',hp:20,x:10,seen:true}
  v.units.push(foe,{...foe,x:3,hp:0},{...foe,x:3,transport:true},{...foe,x:3,seen:false})
  assert.deepEqual(pressure(M,v,leader),{close:1,direct:0,magic:1})
  foe.x=6
  assert.equal(pressure(M,v,leader).direct,1)
})
test('reserve once then spend the next available slot according to the chosen programme',()=>{
  const {M,v}=sample()
  assert.equal(choose(M,v,plans.veil).type,'tailwind')
  v.bag.tailwind=1
  assert.equal(choose(M,v,plans.veil).type,'forge')
  v.round++
  assert.equal(choose(M,v,plans.course).type,'vigor')
  M.townBlocked=()=>true
  assert.equal(choose(M,v,plans.course),undefined)
})
test('the native fallback starts from the updated frame and is not restarted mid-turn',()=>{
  const {M,v}=sample()
  const log=[],baseline=[]
  const driver=player(plans.veil)(M,{notify:e=>log.push(e)},live=>{
    baseline.push(live)
    return {next:()=>({kind:'end'})}
  },()=>{})
  const turn=driver(v)
  assert.equal(turn.next(v).type,'tailwind')
  const paid=Object.assign(Object.create(v),{bag:{tailwind:1}})
  M.townBlocked=()=>true
  assert.equal(turn.next(paid).kind,'end')
  assert.equal(turn.next(paid).kind,'end')
  assert.equal(log.length,1)
  assert.equal(baseline.length,1)
  assert.equal(baseline[0],paid)
})

const archive=fileURLToPath(new URL('../training/mistvale/evolution/inlet-ferry-economy/',import.meta.url))
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
for(const sub of existsSync(archive)?readdirSync(archive):[]){
  if(!/^[a-f0-9]{64}$/.test(sub))continue
  const dir=join(archive,sub)
  const files=readdirSync(dir).filter(t=>/^summary-[0-9]+\.json$/.test(t))
  if(!files.length)continue
  test('sealed blocks, no duplicates counted twice, every decision points at the issued command '+sub.slice(0,8),()=>{
    const read=file=>JSON.parse(readFileSync(join(dir,file+'.json')))
    const plan=read('plan'),key=digest(plan)
    assert.equal(plan.revision,sub)
    assert.equal(plan.split,'search')
    const count=Math.max(...files.map(t=>Number(t.split('-')[1].split('.')[0])))
    const seen=new Set(),wins=[]
    let chain=key
    for(let n=1;n<=count;n++){
      const {arm,j}=plan.schedule[n-1],{map,seat,before}=plan.jobs[j],{i}=map
      assert.ok(map.config.seed>0&&map.config.seed<0x80000000&&!before.win)
      const page=read('item-'+n)
      assert.deepEqual([page.chain,page.key,page.n,page.i,page.seat,page.arm],[chain,key,n,i,seat,arm])
      const item=JSON.parse(gunzipSync(readFileSync(join(dir,'games',i+'-'+seat+'-'+arm+'.json.gz'))))
      const {one,request,receipt,link}=item
      assert.equal(request,digest([key,i,map.terrain,seat,arm]))
      assert.equal(link,digest([request,one,receipt]))
      assert.deepEqual([link,receipt.hash,receipt.repairs,receipt.n,one.data.result.winner],
        [page.link,page.y.hash,0,page.y.actions,page.y.winner])
      assert.equal(receipt.n,one.data.trace.length)
      assert.equal(receipt.hash,createHash('sha256').update(one.data.trace.map(a=>JSON.stringify(a)+'\n').join('')).digest('hex'))
      assert.equal(one.data.result.rounds,page.y.rounds)
      assert.equal(one.data.result.losses[seat],page.y.losses)
      assert.equal(page.y.win,page.y.winner===seat)
      for(const e of one.orders[seat])assert.deepEqual(one.data.trace[e.offset],[seat,e.round,e.action])
      assert.deepEqual(one.observations.map(e=>e.offset),one.orders[seat].map(e=>e.offset))
      assert.equal(page.used,one.orders[seat].length)
      assert.equal(page.used,one.observations.length)
      chain=digest(page)
      seen.add(page.y.hash)
      if(page.y.win)wins.push([i,arm,n,link])
      if(n%4===0)assert.deepEqual(read('summary-'+n),{key,chain,n,unique:seen.size,wins})
    }
  })
}

const sprint=join(archive,'714c825564178d663b46361b6d98eb6ccf618a022a57d1f0e51c6c59be82a6e1')
if(existsSync(join(sprint,'summary-24.json'))){
  test('the war and city receipts distinguish the time of elimination and the time of victory',()=>{
    for(const [i,arm,hits,out,rounds,losses] of [
      [7296,'pincer',[[5,9],[5,16],[5,15],[6,12]],6,6,4],
      [7341,'column',[[5,8],[5,14],[5,11],[5,15]],5,14,0]
    ]){
      const {one:{data:{trace,result}}}=JSON.parse(gunzipSync(readFileSync(join(sprint,'games',i+'-1-'+arm+'.json.gz'))))
      const own=trace.filter(([k])=>k===1)
      assert.deepEqual(own.filter(([,,a])=>a.target===1&&a.kind==='attack').map(([,r,a])=>[r,a.id]),hits)
      assert.deepEqual([result.winner,result.outAt[0],result.rounds,result.losses[1],result.lordHP[1]],[1,out,rounds,losses,48])
      const wind=own.filter(([,r,a])=>r<=out&&a.item==='tailwind'&&a.kind==='use').map(([,r])=>r)
      assert.deepEqual(wind,i===7296?[5,6]:[5])
      if(i===7341)assert.deepEqual(result.city[1],{buildings:4,project:3,complete:true})
    }
  })
}
