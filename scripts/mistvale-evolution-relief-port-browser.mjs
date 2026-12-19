// Training fixtures only. Advance opponents in Node and send one live
// public observation at a time to the actual standalone Chromium page.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {compileFunction} from 'node:vm'
import {parseArgs} from 'node:util'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {publicFrame} from './mistvale-evolution-council-browser.mjs'
import {masked} from './mistvale-evolution-beacon-browser.mjs'
import {compare as reference} from './mistvale-evolution-sentry-browser.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {setup} from './mistvale-evolution-relief-fleet.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {muster} from './mistvale-evolution-relief-muster.mjs'
import {budget} from './mistvale-evolution-relief-budget.mjs'
import {exportTrial,presets,store} from './mistvale-evolution-relief-port.mjs'

const source=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['relief-port','relief-fleet','relief-muster','relief-budget','sentry-browser','beacon-browser',
    'council-browser','sentinel-browser','beacon-orders','runtime','known-forts','adaptive-driver',
    'rendezvous-play','council-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])

// Reuse the sealed public-frame, carry and comparison harness. The
// controller factory and extra diagnostics are isolated in this scope.
function observed(M,v,seat){
  const frame=masked(M,v,seat)
  // Retain public economic slot numbers (an upgrade carries an index).
  // Never compact the plot array or reveal a concealed enemy building.
  frame.layout.armies=[[...M.recruitTypes(v)]]
  const {fieldCap,economy}=M.mapOf(v)
  frame.layout.fieldCap=fieldCap
  frame.layout.economy.plots=economy.plots.map(p=>M.explored(v,p)?
    {x:p.x,y:p.y,z:p.z??0,home:p.home,type:p.type}:{x:-1,y:-1,z:0,home:-1})
  // approach() accepts legal scouting destinations. Supply exactly the
  // acting player's live movement overlay, never tiles or enemy orders.
  const point=p=>({x:p.x,y:p.y,z:p.z??0})
  for(const id of Object.keys(frame.routes))frame.routes[id]=M.moves(v,+id,false)
    .map(p=>({...point(p),cost:p.cost,path:p.path.map(point)}))
  return publicOnly(frame)
}
function adapter(){
  const s=readFileSync(new URL('./mistvale-evolution-sentry-browser.mjs',import.meta.url),'utf8')
  const first=s.indexOf('function host(layout)'),end=s.indexOf('export async function compare(')
  assert.ok(first>0&&end>first)
  const code=reference.toString()
  assert.ok(code.includes('constrained(M,ctx,model.intent,model.rule,')&&code.includes('orders:orders.length,hash:digest(orders)'))
  const inject={assert,digest,parent,adaptiveDriver,open,checked,masked:observed,publicFrame,publicOnly,
    constrained:(M,ctx,intent,id)=>(presets[id].budget?budget:muster)(M,ctx,intent,presets[id].mode,[]),
    kinds:orders=>Object.fromEntries(Object.entries(Object.groupBy(orders,t=>t[1].kind)).map(([k,a])=>[k,a.length]))}
  return compileFunction(s.slice(first,end)+'\nreturn ('+code.replace('orders:orders.length,',
    'orders:orders.length,kinds:kinds(orders),')+')',Object.keys(inject))(...Object.values(inject))
}
export const compare=adapter()
function corrected(M,{proof,env},model){
  const repairs=[],log=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,env.config.policy)
    return checked(M,team,budget(M,team,model,presets.relief.mode,log),t=>repairs.push(t))
  })
  return {data,log,repairs}
}
export function samples(M,intent){
  const db=setup(),get=input(),cases={fixed:[],muster:[],relief:[]}
  assert.deepEqual(db.model,intent)
  for(const i of [432,420,498]){
    const seat=1,t=db.rows.find(t=>t.i===i&&t.seat===seat)
    const src=get(t),{proof,env}=src,policy=env.config.policy
    assert.deepEqual([proof.row.i,proof.row.seat,proof.row.terrain,proof.row.split,proof.row.rival],
      [i,seat,t.terrain,'search','v1312'])
    for(const route of Object.keys(cases)){
      if(i===498&&route==='fixed')continue
      let game,link
      if(route==='relief'){
        game=corrected(M,src,intent)
        link=digest([source,proof,policy,intent,game])
      }else{
        const method=route==='fixed'?'6-13':'muster'
        const task=db.plan.list.find(q=>q.id===i+'/'+seat&&q.method===method)
        assert.deepEqual(task.mode,presets[route].mode)
        const record=packed(join(db.dir,method,i+'-'+seat+'.json.gz'))
        assert.equal(digest([digest(db.plan),proof,policy,task]),record.request)
        assert.equal(digest([record.request,record.game]),record.link)
        ;({game,link}=record)
      }
      const {data,log,repairs}=game
      assert.equal(data.hash,traceHash(data.trace))
      assert.equal(data.terrain,t.terrain)
      assert.deepEqual(repairs,[])
      const stops=log.filter(t=>t.stopTrade)
      const until=data.trace.at(-1)[1]
      cases[route].push({proof,policy,data,events:data.events,expected:[],index:t.index,i,seat,route,until,link,
        fog:proof.row.config.fog,stops,log:digest(log),launch:log.find(t=>t.launched)?.round??null})
    }
  }
  return cases
}
export function correction(cases){
  const before=cases.muster.find(t=>t.i===498),after=cases.relief.find(t=>t.i===498)
  const j=before.data.trace.findIndex((t,k)=>digest(t)!==digest(after.data.trace[k]))
  assert.ok(j>0&&after.stops.length>0)
  const [seat,round,prior]=before.data.trace[j],next=after.data.trace[j][2]
  assert.deepEqual([seat,round,prior],[after.seat,after.stops[0].round,after.stops[0].stopTrade])
  assert.deepEqual(after.data.trace[j].slice(0,2),[seat,round])
  const count=t=>t.events.filter(e=>e.round===round&&e.action.kind==='move').length
  return {i:498,seat,offset:j,round,prior,next,before:count(before),after:count(after)}
}
export async function exercise({verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,receipt,intent}=exportTrial({verify})
  const cleanup=[],M=runtime(),undo=installKnownForts(M),rows=[]
  let trade
  try{
    const cases=samples(M,intent)
    trade=correction(cases)
    console.log({trade})
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    for(const [id,group] of Object.entries(cases)){
      const {file,hash}=receipt.assets[id]
      await page.goto(pathToFileURL(join(folder,file)).href)
      await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
      assert.equal(await page.evaluate(()=>navigator.onLine),false)
      assert.equal(await page.locator('meta[name="mistvale-relief-model"]').getAttribute('content'),hash)
      assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),hash)
      for(const f of group){
        const r=await compare(page,M,{intent,rule:id},f)
        assert.equal(r.orders,f.fog==='off'?f.data.trace.filter(([s])=>s===f.seat).length:f.events.length)
        rows.push({...r,stops:f.stops,launch:f.launch,log:f.log,trace:f.data.hash})
        console.log(id,r.i,r.seat,r.fog,r.orders,r.stages)
      }
    }
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  const summary={source,receipt,rows,trade}
  write(folder,'browser-'+source,summary,verify)
  store(folder,'README.md',explain(summary),verify)
  console.log({folder,source,orders:rows.reduce((n,t)=>n+t.orders,0)})
  return summary
}
function explain({source,rows,trade}){
  return ['# 集结与补给实验','',
    '双击 Mistvale-Relief.html 可离线试用。进入大地图托管设置，开启「大地图指挥」，选择「集结与补给实验」，使用均衡、辅助培养和自动优先对手，再托管一回合。托管会自动存档，可按 Esc 或点「接管部队」停止。没有替换正式版。','',
    '试用版根据公开敌情、队伍行程与风行香库存调整集结时机。连续交易中若要对同种物资反向买卖，会中止该轮采购并恢复行动。普通行动交回 Shared。','',
    '另两份页面仅用于复盘，保留原有交易往复风险。Mistvale-Muster.html 根据意图动态决策。Mistvale-Muster-Fixed.html 采用固定的第 6 回合与 13 格参数。两者都没有交易保护。','',
    '## 训练图逐令对照','',
    '原版来自训练档案，试用版用相同原生引擎、席位与对手重算。断网 Chromium 逐步接收公开观察，敌方命令仅在 Node 执行。无雾核对全部己方指令，有雾核对各轮交回 Shared 前的自定义指令。用例只检查代码一致性，不估计胜率。图号及席位从零起算。','',
    '版本 | 图 / 席位 | 视野 | 到第几回合 | 指令数 | 拦截交易次数','---|---|---|---:|---:|---:',
    ...rows.map(r=>[presets[r.route].title,r.i+' / '+r.seat,r.fog==='off'?'无雾':'有雾',r.until,r.orders,r.stops.length].join(' | ')),
    '', '图 498 第 1 号席位在第 '+trade.round+' 回合出现首处分歧。相同前缀共 '+trade.offset+
      ' 条全场指令。原指令为 '+JSON.stringify(trade.prior)+'，试用版改为 '+JSON.stringify(trade.next)+
      '。本轮自定义移动从 '+trade.before+' 次变为 '+trade.after+' 次。','',
    '## 复核命令','',
    '    node scripts/mistvale-evolution-relief-port.mjs --verify',
    '    node scripts/mistvale-evolution-relief-port-browser.mjs --verify',
    '    node --test tests/mistvale-evolution-relief-port.test.mjs','',
    '页面摘要见 relief-portable.json，核对记录见 browser-'+source+'.json。',''].join('\n')
}
if(import.meta.main)await exercise(parseArgs({options:{verify:{type:'boolean'}}}).values)
