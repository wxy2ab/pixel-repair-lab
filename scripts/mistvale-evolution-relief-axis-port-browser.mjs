// Public edition only. Recompute fogged training fixtures with public fire
// lanes. Do not consult development results or read future moves in play.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {compileFunction} from 'node:vm'
import {parseArgs} from 'node:util'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {input,parent,setup as council,book,inspect} from './mistvale-evolution-council-games.mjs'
import {publicFrame} from './mistvale-evolution-council-browser.mjs'
import {masked} from './mistvale-evolution-beacon-browser.mjs'
import {compare as reference} from './mistvale-evolution-sentry-browser.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {setup} from './mistvale-evolution-relief-adjust.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {pilot,route} from './mistvale-evolution-relief-axis-port.mjs'
import {exportTrial,file} from './mistvale-evolution-relief-axis-port-public.mjs'
import {publicAPI,publicAxis,publicBudget} from './mistvale-evolution-relief-public.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'

const source=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['relief-axis-port','relief-axis-port-public','relief-public','relief-port-browser','relief-compare','relief-adjust','sentry-browser',
    'beacon-browser','council-browser','sentinel-browser','beacon-orders','runtime','known-forts',
    'adaptive-driver','council-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const comparison='dc6594e199da63abb63930c2e26dbd529ea62e5bcb2325d428a9ae77f0730502'
const ids=['353/3','292/1','308/2','503/0','498/1']
function take(name,a,b){
  const text=readFileSync(new URL('./mistvale-evolution-'+name+'.mjs',import.meta.url),'utf8')
  const start=text.indexOf(a),end=text.indexOf(b,start)
  assert.ok(start>0&&end>start)
  return text.slice(start,end)
}
function adapter(){
  const observe=take('relief-port-browser','function observed(M,v,seat)','function adapter()')
  const redacted=compileFunction(observe+'\nreturn observed',['masked','publicOnly'])(masked,publicOnly)
  const fixture=take('sentry-browser','function host(layout)','export async function compare(')
  const deps={assert,digest,parent,adaptiveDriver,open,checked,masked:redacted,publicFrame,publicOnly,
    constrained:(M,ctx,intent,rule,report)=>pilot(rule==='staged'?M:publicAPI(M),ctx,intent,report)}
  const original=reference.toString(),fields='mode:t.mode,fields:digest(t.pick.x)'
  assert.ok(original.includes(fields)&&original.includes('constrained(M,ctx,model.intent,model.rule,'))
  const code=original.replace(fields,'assignment:t.assignment,fields:digest(t.bids)')
  return compileFunction(fixture+'\nreturn ('+code+')',Object.keys(deps))(...Object.values(deps))
}
const compare=adapter()
export function sample(t,src,record,until){
  const {proof,env}=src,{row}=proof,{config}=row,{i,index,players,seat}=t
  const {data,log,repairs=[]}=record.game
  assert.deepEqual([row.i,row.seat,row.split,row.rival,config.sides,row.terrain],
    [i,seat,'search','v1312',players,data.terrain])
  assert.equal(data.hash,traceHash(data.trace))
  assert.deepEqual(repairs,[])
  const key=route(config.sides,config.victory)
  until??=data.trace.at(-1)[1]
  const events=data.events.filter(e=>e.round<=until)
  assert.ok(events.length>0)
  const expected=log.filter(t=>t.assignment!=null&&t.round<=until).map(t=>{
    const offset=data.trace.findIndex(([k,r])=>k===seat&&r===t.round)
    assert.ok(offset>=0)
    return {...t,offset}
  })
  assert.equal(expected.length,key==='flank'?1:0)
  return {proof,policy:env.config.policy,data,events,expected,index,i,seat,route:key,until,
    link:record.link,fog:config.fog,players,stops:log.filter(t=>t.stopTrade).length}
}
// At a fixed old position replay only the public attack menu for one actor.
// Change unknown terrain alone, not routes, occupancy or any unit's stats.
// This temporary isolated diagnostic runs only in the serial Node harness.
export function witness(M,proof,data){
  const g=open(proof.row.config),moves=M.moves,scenario=M.scenarioMap
  try{
    assert.equal(g.s.rng>>>0,data.combat)
    for(const [seat,round,a] of data.trace.slice(0,675)){
      assert.deepEqual([g.side,g.s.round],[seat,round])
      assert.ok(g.act(a))
    }
    const live=g.view(),s=M.v4Visible(live),m=M.mapOf(s)
    const u=s.units.find(t=>t.id===21),v=s.units.find(t=>t.id===7)
    const c={s,ranked:[{lord:v}],line:[u],range:new Map([[u,M.stats(u)]])}
    const menus=[false,true].map(avoid=>moves(live,u.id,avoid))
    const tiles=m.tiles.map((row,y)=>Array.from({length:row.length},(_,x)=>
      M.explored(s,{x,y,z:0})?row[x]:'m').join(''))
    const alt={...m,tiles,layers:[{...m.layers[0],tiles}]}
    M.moves=(_,id,avoid)=>{assert.equal(id,u.id);return menus[+!!avoid]}
    const probe=()=>({legacy:M.v12Orders.volley(c,live)??null,
      public:publicAPI(M).v12Orders.volley(c,live)??null})
    const before=probe()
    M.scenarioMap=view=>view.ffaId===s.ffaId?alt:scenario(view)
    assert.equal(M.mapOf(s),alt)
    const after=probe()
    assert.deepEqual(data.trace[675],[3,8,before.legacy])
    assert.deepEqual(before.legacy,{kind:'move',id:21,x:36,y:2,z:0})
    assert.deepEqual(after.legacy,{kind:'move',id:21,x:38,y:1,z:0})
    assert.ok(M.explored(s,before.legacy)&&!M.sight(s,before.legacy,v,tiles))
    assert.ok(!M.explored(s,after.legacy))
    assert.equal(before.public,null)
    assert.deepEqual(after.public,before.public)
    return {i:353,seat:3,round:8,offset:675,actor:u.id,target:v.id,menu:digest(menus),before,after}
  }finally{
    M.moves=moves
    M.scenarioMap=scenario
    g.dispose()
  }
}
function corrected(M,f,intent){
  if(f.fog==='off')return {...f,before:f.data.hash}
  const {proof,policy}=f,log=[],repairs=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,policy)
    const start=f.route==='flank'?publicAxis(M,team,intent,'flank',log):
      publicBudget(M,team,intent,{intent:true},log)
    return checked(M,team,start,e=>repairs.push(e))
  })
  const game={data,log,repairs},link=digest([source,f.link,proof,policy,intent,game])
  assert.equal(data.combat,f.data.combat)
  const next=sample(f,{proof,env:{config:{policy}}},{game,link})
  return {...next,before:f.data.hash}
}
export function samples(intent){
  const db=setup(),get=input(),key=digest(db.plan),path=join(db.dir,'compare',comparison)
  assert.deepEqual(db.model,intent)
  write(db.dir,'plan',db.plan,true)
  const before=read(join(db.dir,'33','summary.json')),base=read(join(db.dir,'33','attempts.json'))
  assert.equal(before.key,key)
  assert.equal(before.attempts,digest(base))
  const plan=read(join(path,'plan.json')),final=read(join(path,'24','summary.json'))
  const rows=read(join(path,'24','attempts.json'))
  assert.equal(digest(plan),comparison)
  assert.equal(plan.source,digest(before))
  assert.equal(plan.model,db.plan.model)
  assert.equal(final.key,comparison)
  assert.equal(final.hash,digest(rows))
  assert.equal(rows.length,51)
  const list=ids.map(id=>{
    const t=db.rows.find(t=>t.i+'/'+t.seat===id),src=get(t),{proof,env}=src
    assert.equal(proof.row.config.victory,'leaders')
    const flank=t.players>2,k=flank?'flank':'budget'
    const parent=flank?rows.find(t=>t.id===id).flank:base.find(t=>t.id===id).choices.budget
    const record=packed(join(flank?path:db.dir,k,t.i+'-'+t.seat+'.json.gz'))
    const request=digest(flank?[comparison,proof,env.config.policy,k]:[key,k,proof,env.config.policy])
    assert.equal(record.request,request)
    assert.equal(record.link,digest([request,record.game]))
    assert.equal(record.link,parent.link)
    assert.equal(record.game.data.hash,parent.score.hash)
    const f=sample(t,src,record)
    if(flank)assert.equal(f.expected[0].assignment,parent.assignment)
    else assert.ok(f.stops>0)
    return f
  })
  const c=council(),t=c.tasks.find(t=>t.i===154&&t.seat===1),src=get(t)
  assert.equal(c.plan.model,plan.model)
  assert.equal(src.proof.row.config.victory,'eliminate')
  assert.deepEqual(inspect(t,src),book(c).rows.find(r=>r.i===154&&r.seat===1))
  const {link,data,log}=packed(t.file)
  const test=sample(t,src,{game:{data,log},link},4)
  assert.ok(test.events.some(t=>t.stage==='deploy'))
  return [...list,test]
}
function guide(rows){
  const title={flank:'多人领主',muster:'双人领主',staged:'歼灭'}
  const fog={partial:'部分雾',all:'全雾',off:'无雾'}
  return ['# 可见射位与选向实验','',
    '双击 '+file+' 即可离线试用。在托管设置中开启「大地图指挥」，选择「可见射位与选向实验」，使用均衡、辅助培养和自动优先对手，再托管一回合。托管会自动存档，按 Esc 或点「接管部队」可停止。正式版和旧的集结实验均未改变。','',
    '## 规则','',
    '- 双人领主战按公开局势集结、备货，遇到同种材料反向买卖时中止该轮采购并恢复行动。','- 三方和四方领主战在第 2 至 5 回合间最多选定一次主攻方向。比较第四名战士的抵达时间，剔除慢于最快路线 2.5 回合以上的方向。若预测有差异，优先选择对我方施压较低、倾向别处的对手。第 10 回合后解除方向锁定。','- 歼灭战沿用分阶段布阵及近战策略。三种路径均保留 Shared 和军令合法性检查。','',
    '## 雾中射位修正','',
    '训练图 353/3 原局第 8 回合第 676 条全场指令前，固定合法移动菜单，只将未探索地形替换为阻挡格。旧版给 21 号单位的落点从 (36,2) 变成 (38,1)。前者没有已知的完整射线，后者尚未探索。新版在两张图上均拒绝该单位的这次射击准备。旧版仅供问题复盘。','',
    '领主战的集火分支只对已知射位、已知移动路径和可见目标做预演。至少一侧射线须全部已知且畅通。水面端点若存在未知邻格，也放弃预演。普通探索仍可使用该单位在引擎中获准的移动菜单。修正范围限于集火分支，未改变歼灭战和 Shared。','',
    '## 断网逐令复核','',
    '训练档案的对手为 V13.12。此处复核执行一致性，没有使用开发图或估计对战胜率。多人另核对首次选向的时间、目标和全部可选方向的原始评分。目标为当前玩家视角的相对阵营，图号和席位从零起算。','',
    '样例 | 规则 | 视野 | 对照至回合 | 选向回合 / 目标 | 己方指令','---|---|---|---:|---|---:',
    ...rows.map(r=>[r.i+'/'+r.seat,title[r.route]+'（'+r.players+' 方）',fog[r.fog],r.until,
      r.votes.length?r.votes[0].round+' / '+r.votes[0].assignment:'无',r.orders].join(' | ')),
    '', '合计 '+rows.reduce((n,t)=>n+t.orders,0)+' 条。原生引擎推进其余席位，离线页面每次仅收到当前公开观察。无雾按原档核对所列回合内的全部己方指令。雾中训练图使用修正后的原生控制器从头重算，核对每轮首次回交 Shared 前的自定义指令。歼灭战只核对到第 4 回合，其余样本核到对应对局结束。','',
    '    node scripts/mistvale-evolution-relief-axis-port-public.mjs --verify',
    '    node scripts/mistvale-evolution-relief-axis-port-browser.mjs --verify',
    '    node --test tests/mistvale-evolution-relief-axis-port.test.mjs','',
    '导出摘要见 relief-axis-public.json，逐例核查记录见 browser-'+source+'.json。',''].join('\n')
}
export async function exercise({verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,receipt,intent}=exportTrial({verify}),cases=samples(intent)
  const cleanup=[],M=runtime(),undo=installKnownForts(M),rows=[]
  let counterexample
  try{
    counterexample=witness(M,cases[0].proof,cases[0].data)
    const actual=cases.map(f=>corrected(M,f,intent))
    console.log(actual.map(f=>[f.i,f.data.hash,f.before===f.data.hash]))
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-relief-axis-model"]').getAttribute('content'),receipt.hash)
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    for(const f of actual){
      const r=await compare(page,M,{intent,rule:f.route},f)
      const total=f.data.trace.filter(([k,round])=>k===f.seat&&round<=f.until).length
      assert.equal(r.orders,f.fog==='off'?total:f.events.length)
      rows.push({...r,players:f.players,stops:f.stops,trace:f.data.hash,before:f.before})
      console.log(r.i,r.seat,r.route,r.fog,r.orders,r.votes)
    }
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  const summary={source,receipt,comparison,counterexample,rows}
  write(folder,'browser-'+source,summary,verify)
  store(folder,'README.md',guide(rows),verify)
  console.log({folder,source,orders:rows.reduce((n,t)=>n+t.orders,0)})
  return summary
}
if(import.meta.main)await exercise(parseArgs({options:{verify:{type:'boolean'}}}).values)
