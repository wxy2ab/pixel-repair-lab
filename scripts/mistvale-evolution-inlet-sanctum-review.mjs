import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
const home=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
const keys={
  "origin": "50294d11bc408f064dfb00f3b4b08d88432e63aca7a5d8fecbabddc18783877e",
  "repair": "8504a94a25ac7b0bf0c4816d9d8012e59559895ab349cce5b53d9a150fd123cb",
  "run": "3e50bc94a0e42dd3fae68ae9da07fe855e72e25e5be45c8ff3f17f278a413ac6",
  "outer": "9f1d36126816f1636f0ead2ee78f6d84985b619cab1f33b3e629102e7cc6dc14",
  "transfer": "1c92c07a3ad5063d378520f42bcfa6972a3defe9e0f43653528e7cbcf95dbefd",
  "exchange": "2848f4003a59d287e29c63fdca951e166e17ae9368457db2b80eb183f284d1e9"
}
const digest=t=>createHash('sha256').update(JSON.stringify(t)).digest('hex')
const doc=(name,k)=>JSON.parse(readFileSync(join(home,'inlet-sanctum-'+name,keys[name],k+'.json')))
const unique=a=>new Set(a.map(t=>t.result.hash)).size
function save(dir,name,data,verify){
  const file=join(dir,name)
  if(!verify&&!existsSync(file))writeFileSync(file,data,{encoding:'utf8',flag:'wx'})
  assert.equal(readFileSync(file,'utf8'),data)
}
function proof(name,t){
  const {i,seat,arm}=t
  const file=join(home,'inlet-sanctum-'+name,keys[name],'games',[i,seat,arm].join('-')+'.json.gz')
  const {request,one,receipt,link}=JSON.parse(gunzipSync(readFileSync(file)))
  assert.equal(request,digest([keys[name],i,one.data.terrain,seat,arm]))
  assert.equal(link,digest([request,one,receipt]))
  assert.deepEqual([t.link,t.result.hash,t.result.actions,one.data.trace.length,one.data.repairs,receipt.repairs],
    [link,receipt.hash,receipt.n,receipt.n,[],0])
  for(const z of one.orders[seat])assert.deepEqual(one.data.trace[z.offset],[seat,z.round,z.action])
}
export function run(verify=false){
  const all=[]
  for(const [group,key]of Object.entries(keys)){
    const p=doc(group,'plan')
    assert.deepEqual([digest(p),p.split],[key,'search'])
    if(group==='origin')continue
    const info=doc(group,'summary')
    assert.equal(info.key,key)
    if(group==='repair'){
      proof(group,{...info,i:p.t.i,seat:p.t.seat,arm:'repair'})
      assert.equal(info.events.length,1)
      continue
    }
    const rows=doc(group,'rows')
    assert.equal(info.hash,digest(rows))
    assert.equal(info.n,rows.length)
    for(const t of rows){
      proof(group,t)
      const control=group==='transfer'?'base':group==='exchange'?'corridor':p.methods[t.arm].guild?'guild':'base'
      const old=group==='transfer'?{link:t.control,result:t.prior}:group==='exchange'?doc('outer','corridor'):doc('origin',control)
      assert.equal(old.link,t.control)
      all.push({...t,group,controlName:control,oldWin:old.result.win})
    }
  }
  const gallery=all.filter(t=>t.group!=='transfer'),transfer=all.filter(t=>t.group==='transfer')
  const lines=[['组','训练图','席','方案','同席对照','对照胜','候选胜','共同前缀指令','首次分歧回合','主将存活到','终局回合','全场超时','己方损兵','主将遭远射','其中可屏护','我方攻击敌将','击杀敌将','补移重规划','指令总数','完整轨迹摘要']]
  for(const t of all)lines.push([t.group,t.i,t.seat,t.arm,t.controlName,+t.oldWin,+t.result.win,t.common,
    t.first?.[1]??'',t.report.alive,t.result.rounds,+t.result.timeout,t.result.losses,t.physical,t.protected,
    t.report.own.length,t.report.kills,t.preflights.length,t.result.actions,t.result.hash])
  const table='\ufeff'+lines.map(x=>x.join(',')).join('\r\n')+'\r\n'
  const summary={archives:keys,table:digest(table),commands:all.reduce((n,t)=>n+t.result.actions,0),
    anchor:{n:gallery.length,distinct:unique(gallery),wins:gallery.filter(t=>t.result.win).length,engaged:gallery.filter(t=>t.report.own.length).map(t=>t.arm),kills:gallery.filter(t=>t.report.kills).map(t=>t.arm)},
    transfer:{n:transfer.length,prior:transfer.filter(t=>t.prior.win).length,wins:transfer.filter(t=>t.result.win).length,
      gained:transfer.filter(t=>!t.prior.win&&t.result.win).map(t=>[t.i,t.seat]),lost:transfer.filter(t=>t.prior.win&&!t.result.win).map(t=>[t.i,t.seat])}}
  const dir=join(home,'inlet-sanctum')
  if(!verify)mkdirSync(dir,{recursive:true})
  save(dir,'review.csv',table,verify)
  save(dir,'summary.json',JSON.stringify(summary,null,2)+'\n',verify)
  console.log(summary)
}
if(import.meta.main)run(process.argv.includes('--verify'))
