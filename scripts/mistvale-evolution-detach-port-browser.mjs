// Parity, not win-rate estimation. Replay sequenced commands only in Node.
// The actual offline page receives exactly one public observation at a time.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import {compileFunction} from 'node:vm'
import {parseArgs} from 'node:util'
import {offline} from '../tests/mistvale-browser.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {publicOnly} from './mistvale-evolution-sentinel-browser.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {publicFrame} from './mistvale-evolution-council-browser.mjs'
import {masked} from './mistvale-evolution-beacon-browser.mjs'
import {compare as reference} from './mistvale-evolution-sentry-browser.mjs'
import {detach} from './mistvale-evolution-detach-policy.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {examples} from './mistvale-evolution-detach-port-fixtures.mjs'
import {exportTrial,file} from './mistvale-evolution-detach-port.mjs'

const source=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['detach-port','detach-port-fixtures','detach-policy','detach-lanes','sentry-browser','beacon-browser',
    'sentinel-browser','council-browser','beacon-orders','runtime','known-forts','adaptive-driver',
    'council-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
function adapter(){
  const s=readFileSync(new URL('./mistvale-evolution-sentry-browser.mjs',import.meta.url),'utf8')
  const a=s.indexOf('function host(layout)'),b=s.indexOf('export async function compare(')
  assert.ok(a>0&&b>a)
  const code=reference.toString(),old='seen.map(t=>({round:t.round,mode:t.mode,fields:digest(t.pick.x)}))'
  assert.ok(code.includes(old)&&code.includes('constrained(M,ctx,model.intent,model.rule,'))
  const deps={assert,digest,parent,adaptiveDriver,open,checked,masked,publicFrame,publicOnly,
    constrained:(M,ctx,intent,ignored,observe)=>detach(M,ctx,{intent},observe)}
  const body=s.slice(a,b)+'\nreturn ('+code.replace(old,'seen')+')'
  return compileFunction(body,Object.keys(deps))(...Object.values(deps))
}
const compare=adapter()
export function review(f,r){
  assert.deepEqual(r.votes,f.expected)
  assert.equal(r.commands,digest(f.events.map(({offset,...e})=>({...e,offset}))))
  const expected=f.fog==='off'?f.data.trace.filter(([k,n])=>k===f.seat&&n<=f.until).length:f.events.length
  assert.equal(r.orders,expected)
  assert.ok(r.stages['salvo-hit']>0)
  return {...r,trace:f.data.hash,fullTraceLength:f.data.trace.length,rounds:f.data.trace.at(-1)[1]}
}
function explain(summary){
  const {rows,receipt}=summary
  const sum=f=>rows.reduce((n,t)=>n+f(t),0)
  return ['# 协同集火实验','',
    '双击 Mistvale-Detach.html 即可离线试用。进入大地图托管设置，开启「大地图指挥」，选择「协同集火实验」，使用均衡、辅助培养和自动优先对手，再托管一回合。托管会自动存档。按 Esc 或点「接管部队」可停止。默认 AI 和其他离线页均未修改。','',
    '## 何时接管','',
    '沿用分阶段布阵和近战控制器。领主战在己方回合开始和部分补给使用后，尝试给不同攻击者分配互不冲突的射位。先检查公开可见的敌方领主，再评估攻击收益、反击风险与第一人让位后的协同空间。实际行军后重新检查能否出手。歼灭战继续使用原分阶段控制器。','',
    '原生与浏览器使用同一份部署代码、意图参数和 Shared 回退。已对照预先登记的候选摘要 '+receipt.key+'。训练局、敌方指令与胜负没有写入试用页面。','',
    '## 断网执行复核','',
    '在 3 个会触发集火的双人领主战训练样本上，分别从开局用原生引擎对 V13.12 运行。Node 推进各方轨迹，断网 Chromium 逐步接收当时的公开观察。总计 '+sum(t=>t.orders)+' 条己方命令和 '+sum(t=>t.votes.length)+' 次集火决策一致，核对内容包括目标、射位、攻击者、预期伤害和分配数。','',
    '图 / 席位 | 视野 | 截至回合 | 核对指令 | 集火决策 | 军令 / 移动 / 攻击',
    '---|---|---:|---:|---:|---:',
    ...rows.map(t=>[t.i+'/'+t.seat,t.fog==='off'?'无雾':'部分雾',t.until,t.orders,t.votes.length,
      ['order','move','hit'].map(k=>t.stages['salvo-'+k]??0).join(' / ')].join(' | ')),
    '', '图号和席位从零起算。无雾样本核对到所列回合的全部己方命令。雾中样本按轮核对首次交回 Shared 前的自定义命令，保留未知地形遮罩。未验证雾中 Shared 后续行动，也不能据这三局估计胜率或断言多方对局表现。','',
    '## 复核','',
    '    node scripts/mistvale-evolution-detach-port.mjs --verify',
    '    node scripts/mistvale-evolution-detach-port-fixtures.mjs --verify',
    '    node scripts/mistvale-evolution-detach-port-browser.mjs --verify',
    '    node --test tests/mistvale-evolution-detach-port.test.mjs','',
    '页面及源码摘要见 detach-portable.json。训练轨迹保存在 training 子目录，浏览器验证记录见 browser-'+source+'.json。',''].join('\n')
}
export async function exercise({verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const params=exportTrial({verify}),{folder,receipt,intent}=params
  const M=runtime(),undo=installKnownForts(M),cleanup=[],rows=[]
  try{
    const fixtures=examples(M,params,verify)
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-detach-model"]').getAttribute('content'),receipt.hash)
    assert.equal(digest(await page.evaluate(()=>MV.v1313Model.weights.campaign)),receipt.hash)
    for(const f of fixtures){
      const row=review(f,await compare(page,M,{intent},f))
      rows.push(row)
      console.log(row.i,row.seat,row.fog,row.orders,row.votes.length,row.stages)
    }
  }finally{
    undo()
    for(const close of cleanup)await close()
  }
  const summary={source,receipt,rows}
  write(folder,'browser-'+source,summary,verify)
  store(folder,'README.md',explain(summary),verify)
  console.log({folder,source,orders:rows.reduce((n,t)=>n+t.orders,0)})
  return summary
}
if(import.meta.main)await exercise(parseArgs({options:{verify:{type:'boolean'}}}).values)
