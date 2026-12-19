// The old fixture is only an oracle. Passing its commands to the browser
// would defeat the check. Run the new controller in both runtimes.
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
import {store} from './mistvale-evolution-relief-port.mjs'
import {examples} from './mistvale-evolution-detach-port-fixtures.mjs'
import {exportTrial as prior} from './mistvale-evolution-detach-port.mjs'
import {review} from './mistvale-evolution-detach-port-browser.mjs'
import {clear,exportTrial,file} from './mistvale-evolution-detach-port-clear.mjs'

const source=version([import.meta.url,'../tests/mistvale-browser.mjs','mistvale-v138-ffa.mjs',
  ...['detach-port-clear','detach-port-browser','detach-port-fixtures','sentry-browser','beacon-browser',
    'sentinel-browser','council-browser','beacon-orders','runtime','known-forts','adaptive-driver',
    'council-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])

function adapter(){
  const s=readFileSync(new URL('./mistvale-evolution-detach-port-browser.mjs',import.meta.url),'utf8')
  const a=s.indexOf('function adapter()'),b=s.indexOf('const compare=adapter()')
  assert.ok(a>0&&b>a)
  const code=s.slice(a,b).replace('import.meta.url','url')
  assert.ok(code.includes('detach(M,ctx,{intent},observe)'))
  const deps={assert,digest,parent,adaptiveDriver,open,checked,masked,publicFrame,publicOnly,
    reference,compileFunction,readFileSync,URL,url:import.meta.url,detach:clear}
  return compileFunction(code+'\nreturn adapter()',Object.keys(deps))(...Object.values(deps))
}
const compare=adapter()
function explain({rows,source}){
  const sum=f=>rows.reduce((n,r)=>n+f(r),0)
  return ['# 协同集火 · 已知路线','',
    '双击 Mistvale-Detach-Clear.html 离线试用。在大地图托管中开启「大地图指挥」，选择「协同集火·已知路线」，使用均衡、辅助培养和自动优先对手，再托管一回合。托管会自动存档。按 Esc 或点「接管部队」可停止。','',
    '## 适用规则','',
    '领主战会尝试为不同攻击者分配射位，按实际命令执行后的局面重新检查。歼灭战沿用分阶段部署。两种模式都对假想路线进行遮挡，尤其是敌方下一轮可达范围。未知地形与邻岸尚未探明的水域不参加模拟寻路。真实行动继续使用引擎提供的合法菜单，回退到 Shared 的部分保持原样。','',
    '该页是独立实验版，未改变正式游戏和默认 AI。旧版开发对战的胜率不能直接用作本修正版的实测胜率。模型参数沿用旧版，页面不含训练样本、敌方命令或赛果。','',
    '## 断网复核范围','',
    '训练样本逐指令对照旧存档、修正版 Node 控制器和断网 Chromium。三局均为双人领主战，对手 V13.12。核对了 '+sum(r=>r.orders)+' 条己方指令及 '+sum(r=>r.votes.length)+' 次集火决策，包括目标、射位和预计伤害。','',
    '训练图 / 席位 | 视野 | 截至轮次 | 己方指令 | 集火决策',
    '---|---|---:|---:|---:',
    ...rows.map(r=>[r.i+'/'+r.seat,r.fog==='off'?'无雾':'部分雾',r.until,r.orders,r.votes.length].join(' | ')),'',
    '图号和席位从零开始。无雾样本核对到表列轮次的全部己方命令。部分雾样本只核对各轮首次交回 Shared 前的自定义命令。没有核验雾中回退后的完整行为。样本用于检查实现一致性，未评估胜率。','',
    '## 在仓库根目录复核','',
    '    node scripts/mistvale-evolution-detach-port-clear.mjs --verify',
    '    node scripts/mistvale-evolution-detach-port-clear-browser.mjs --verify',
    '    node --test tests/mistvale-evolution-detach-port-clear.test.mjs','',
    '页面摘要在 clear-portable.json，逐例复核记录在 browser-'+source+'.json。原始训练对局继续保存在旧版训练核验目录。',''].join('\n')
}
export async function exercise({verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {folder,receipt,intent}=exportTrial({verify})
  const base=prior({verify:true})
  assert.equal(base.receipt.hash,receipt.hash)
  assert.notEqual(base.receipt.kernel,receipt.kernel)
  const M=runtime(),undo=installKnownForts(M),cleanup=[],rows=[]
  try{
    const fixtures=examples(M,base,true)
    const page=await offline({after:f=>cleanup.push(f),skip:reason=>{throw Error(reason)}})
    page.setDefaultTimeout(120000)
    page.setDefaultNavigationTimeout(120000)
    await page.goto(pathToFileURL(join(folder,file)).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await page.locator('meta[name="mistvale-detach-clear-model"]').getAttribute('content'),receipt.hash)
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
  assert.equal(rows.reduce((n,r)=>n+r.orders,0),190)
  write(folder,'browser-'+source,summary,verify)
  store(folder,'README.md',explain(summary),verify)
  console.log({folder,source,orders:190})
  return summary
}
if(import.meta.main)await exercise(parseArgs({options:{verify:{type:'boolean'}}}).values)
