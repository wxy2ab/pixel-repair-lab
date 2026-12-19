// Read only the three completed training blocks. No game simulation or fit.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {setup} from './mistvale-evolution-fork-panel.mjs'
import {terminal,validate} from './mistvale-evolution-fork-play.mjs'
import {dir} from './mistvale-evolution-observe-search.mjs'

const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const names={original:'原局',hero:'雇佣英雄',formation:'调整编队',duo:'两人推进',trio:'三人推进'}
const goods={gold:'金',metal:'金属',stone:'石材',wood:'木材',gem:'宝石',crystal:'水晶'}
const coord=a=>'('+[a.x,a.y,a.z??0].join(',')+')'
const roles=t=>[t.front,t.bow,t.magic].join(' / ')

function collect(){
  const env=setup('search-0',true),entries=[],sources=[]
  assert.deepEqual(read(join(env.dir,'config.json')),env.config)
  for(const block of [0,1,2]){
    const book=read(join(env.dir,'block-'+block+'.json'))
    const input=read(join(dir,'input','search-0-'+block+'.json'))
    const hash=digest(input)
    assert.equal(read(join(dir,'through-'+block+'.json')).input,hash)
    assert.equal(book.block,block)
    assert.equal(book.key,env.key)
    assert.equal(book.hash,digest(book.rows))
    const tasks=env.db.tasks.slice(block*27,(block+1)*27)
    assert.equal(book.rows.length,27)
    assert.equal(input.rows.length,27)
    assert.deepEqual({...input,rows:[]},{group:'search-0',key:env.key,block,hash:book.hash,rows:[]})
    sources.push({block,book:book.hash,input:hash})
    for(const [j,task] of tasks.entries()){
      const {seat,i}=task,{base,proof}=env.db.load(task)
      const {race,rival,cases,original,...id}=book.rows[j],r=input.rows[j]
      assert.deepEqual(id,task)
      assert.deepEqual(r,{...task,id:'search-0-'+i,terrain:base.terrain,original,cases:r.cases})
      assert.equal(proof.row.rival,rival)
      assert.equal(rival,'v1312')
      assert.equal(race,proof.row.config.races[seat])
      assert.deepEqual(original,terminal(base,seat))
      assert.deepEqual(r.cases.map(({point,results})=>({point,results})),cases)
      for(const {point,results,x} of r.cases){
        assert.equal(point.context.gold,x['budget/gold'])
        assert.deepEqual(results.original,original)
        assert.deepEqual(Object.keys(results),['original',...Object.keys(point.options)])
        const traces={}
        for(const arm of Object.keys(point.options)){
          const {input,link,...outcome}=results[arm]
          assert.equal(input,digest([env.key,task,base.hash,point,arm]))
          const file=packed(join(env.dir,'games',input+'.json.gz'))
          assert.equal(link,file.link)
          assert.equal(link,digest([input,file.data]))
          assert.deepEqual(outcome,validate(base,seat,point,arm,file.data))
          traces[arm]=file.data.trace
        }
        if(traces.duo)assert.deepEqual(traces.duo.slice(0,point.offset+2),traces.trio.slice(0,point.offset+2))
        entries.push({...task,block,race,point,results,x})
      }
    }
  }
  return {entries,sources,key:env.key}
}

function card(M,entry){
  const {i,seat,players,block,race,point:p,results,x}=entry
  const {context:c,features:f,options,original:a,offset,round}=p
  const buy=p.kind==='purchase'
  const unit=type=>M.baseRank({type,side:0,twilight:race===1&&M.twilightType(type)}).name.zh
  const action=t=>{
    if(t.kind==='recruit')return '招募'+unit(t.type)+' '+coord(t)
    if(t.kind==='hireHero')return M.heroInfo({hero:{id:t.hero,level:1,talents:{}}}).name.zh+' · '+unit(f.hero.type)
    if(t.kind==='move')return '单位 '+t.id+' 移至 '+coord(t)
    if(t.kind==='bond')return '传承'+unit(t.type)
    if(t.op==='train')return '训练 · '+M.economy.courses[t.type].name.zh
    if(t.op==='sell')return '出售'+goods[t.type]
    if(t.op==='craft')return '制造影叶披风'
    if(t.op==='build'||t.op==='upgrade')return (t.op==='build'?'建造':'升级')+M.ecoBuildings[t.type].name.zh
    throw Error(JSON.stringify(t))
  }
  const price=cost=>Object.entries(cost).map(([k,v])=>v+goods[k]).join(' + ')+'，余 '+(c.gold-cost.gold)+' 金'
  const before=buy?f.formation?.before:f.features.ready
  const context=buy?'招募点六格内的前排 / 弓手 / 法系为 '+(before?roles(before)+'，改招后为 '+roles(f.formation.after):'未记录，未生成编队替代项')+'。':
    '可动前排 / 弓手 / 法系为 '+roles(before)+'，推进目标 '+coord(f.goal)+'。两条分支前两步相同。'
  const lines=Object.entries(results).map(([arm,v])=>{
    let desc,spend
    if(buy){
      desc=action(arm==='original'?a:options[arm][0])
      spend=price(arm==='original'?f.hero.originalCost:arm==='hero'?f.hero.cost:{gold:f.formation.cost})
    }else{
      desc=arm==='original'?action(a):f.orders.slice(0,v.issued).map(t=>unit(t.type)+' → '+coord(t.action)).join('，')
      spend=arm==='original'?'沿用原队列':v.issued+' 次移动'+(v.complete?'':'，第三步未执行')
    }
    return '<tr><th>'+names[arm]+'</th><td>'+esc(desc)+'</td><td>'+spend+'</td><td class="'+(v.win?'win':'loss')+'">'+
      (v.win?'胜':v.timeout?'超时':'负')+'</td><td>'+v.rounds+'</td><td>'+v.losses+'</td><td>'+v.actions+'</td></tr>'
  }).join('')
  const key=i+'-'+seat+'-'+p.kind
  return '<article id="c'+key+'"><h3>图 '+i+' · 席 '+seat+'　'+M.clans[race].name.zh+'　'+players+' 方 · '+
    (c.mode==='city'?'经营':'战略')+' · 第 '+round+' 回合</h3><p>前 '+offset+' 条指令完全一致。此时有 '+c.gold+
    ' 金，静态收入 '+x['budget/income']+' 金。我方 '+c.troops+' 个单位，能看到 '+c.visible+' 个敌军，五格内有 '+c.near+' 个。'+context+'</p>'+
    '<div><table><thead><tr><th>方案</th><th>当场下达的指令</th><th>当下成本</th><th>结果</th><th>终局回合</th><th>我方损失</th><th>全局指令</th></tr></thead>'+
    '<tbody>'+lines+'</tbody></table></div>'+
    (results.trio&&results.duo.hash===results.trio.hash?'<p>两种推进的完整指令轨迹相同，不能视为两条不同走法。</p>':'')+
    '<details><summary>核对原始指令、轨迹与文件 · 块 '+block+' / 偏移 '+offset+'</summary><pre>'+
    esc(JSON.stringify({block,i,seat,offset,original:a,options,results},null,2))+'</pre></details></article>'
}

function controls(){
  const $=id=>document.getElementById(id)
  const all=[...document.querySelectorAll('article')]
  function filter(){
    let n=0
    for(const el of all){
      el.hidden=['kind','map','change'].some(k=>$(k).value&&el.dataset[k]!==$(k).value)
      if(!el.hidden)n++
    }
    $('count').textContent=n+' / '+all.length+' 个选择点'
  }
  for(const k of ['kind','map','change'])$(k).onchange=filter
  for(const b of document.querySelectorAll('button'))b.onclick=()=>{
    for(const k of ['kind','map','change'])$(k).value=''
    filter()
    if(b.dataset.to)$('c'+b.dataset.to).scrollIntoView()
  }
  filter()
}

export function report({verify=false}={}){
  const {entries,sources,key}=collect(),M=runtime()
  const rows=[['original','hero'],['original','formation'],['duo','trio']].map(([a,b])=>{
    const cases=entries.map(t=>t.results).filter(r=>r[a]&&r[b])
    const n=f=>cases.filter(r=>f(r[a].win,r[b].win)).length
    return '<tr><th>'+names[a]+' → '+names[b]+'</th><td>'+cases.length+'</td><td>'+n(x=>x)+'</td><td>'+n((_,y)=>y)+
      '</td><td>'+n((x,y)=>!x&&y)+'</td><td>'+n((x,y)=>x&&!y)+'</td></tr>'
  }).join('')
  const maps=[...new Set(entries.map(t=>t.i))]
  const options=maps.map(i=>'<option value="'+i+'">图 '+i+'</option>').join('')
  const cards=entries.map(t=>{
    const changed=new Set(Object.values(t.results).map(r=>r.win)).size>1
    return card(M,t).replace('<article ','<article data-map="'+t.i+'" data-kind="'+t.point.kind+'" data-change="'+Number(changed)+'" ')
  }).join('')
  const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<title>雾河战记 · 同局换一步</title><style>
*{box-sizing:border-box}body{max-width:1120px;margin:auto;padding:14px;color:#233f38;background:#f5f6f1;font:15px/1.6 "Microsoft YaHei",sans-serif}
header,article,section{background:white;padding:17px 20px;border:1px solid #dbe5db;border-radius:12px;margin-bottom:14px}
header{background:#173e35;color:white}header small{color:#f3d999}h1,h2,h3,p{margin:4px 0 9px}h2,h3{font-size:17px}
div{overflow:auto}table{width:100%;border-collapse:collapse;font-size:14px;min-width:650px}th,td{padding:8px;text-align:left;border-bottom:1px solid #dbe5db}
th{white-space:nowrap}thead{background:#edf5f1}.win{color:#087054;font-weight:bold}.loss{color:#b23f26}
button,select{border:1px solid #b6cfc1;color:#144739;background:white;border-radius:6px;padding:7px;margin:3px;cursor:pointer}
button:hover{background:#e6f5ed}details{color:#45675c;margin-top:10px;font-size:13px}summary{cursor:pointer}
pre{overflow-wrap:anywhere;white-space:pre-wrap}nav{position:sticky;top:0;padding:7px 0;background:#f5f6f1}article{scroll-margin-top:110px}
</style></head><body><header><small>雾河战记　/　训练图 search-0　·　块 0 至 2　·　27 图 81 席</small>
<h1>同局换一步</h1><p>保留原局到选择点。招募时只替换一条指令，推进时指定前两步或前三步。随后我方从当前位置重新规划，各方 AI 走到终局。不同选择点分别从原局出发，不能把两处改善相加。</p></header>
<section><h2>先看这几局</h2>
<p>图 9 席 1 只余 15 金。原招募和换前排都输，花光金币雇佣阿伦后第 24 回合获胜。相同地图另一席原本能赢，换法反而都输。</p>
<button data-to="9-1-purchase">图 9 · 雇佣救场</button><button data-to="9-0-purchase">图 9 · 另一席回退</button>
<p>图 10 席 0 换招法系与原兵种同价，只有换编队取胜。推进的第三人也有取舍，同席第五回合两人推进能赢，三人推进输。图 0 席 0 的结果正相反。</p>
<button data-to="10-0-purchase">图 10 · 同价补法系</button><button data-to="10-0-advance">图 10 · 两人胜</button><button data-to="0-0-advance">图 0 · 三人胜</button></section>
<section><h2>所有同点对照</h2><div><table><thead><tr><th>前方案 → 后方案</th><th>同点样本</th><th>前方案胜</th><th>后方案胜</th><th>新增胜</th><th>失去胜</th></tr></thead>
<tbody>${rows}</tbody></table></div>
<p>只在两种方案都存在时配对。4 个招募点没有替代编队。推进按原定方案计数，图 13 席 0 的第三步未执行。两人、三人指先指挥的单位数，与参战方数无关。</p>
<p>示例按结果回看，分数和胜负均未反馈给原局。样本来自同图轮换的训练档案，不能据此推断新图胜率或单一步骤的普遍效应。损失按我方阵亡单位计，指令含所有阵营的完整轨迹。</p>
<details><summary>数据来源与只读复核命令</summary><pre>node scripts/mistvale-evolution-observe-examples.mjs --verify
training/mistvale/evolution/
  routing/search/batch-0/games/图号-席号.json.gz
  fork/search-0/block-块号.json
  fork/search-0/games/分支input.json.gz
  observe/search/${dir.split(/[\\/]/).at(-1)}/input/search-0-块号.json
图、席和偏移从 0 开始。固定随机流 0，对手 V13.12。复核原局和各分支的完整轨迹哈希、地图、随机流、公共前缀、实际下达动作和终局记录，不调用 AI 重赛。
${JSON.stringify({key,sources},null,2)}</pre></details></section>
<nav><select id="kind" aria-label="类型"><option value="">全部场景</option><option value="purchase">招募和雇佣</option><option value="advance">协同推进</option></select>
<select id="map" aria-label="地图"><option value="">所有地图</option>${options}</select>
<select id="change" aria-label="胜负"><option value="">全部结果</option><option value="1">有胜有负</option><option value="0">胜负一致</option></select>
<button>清除筛选</button> <span id="count"></span></nav>${cards}<script>(${controls.toString()})()</script></body></html>\n`
  const path=join(dir,'同局换一步-search-0-0至2.html')
  if(!verify&&!existsSync(path))writeFileSync(path,html,{flag:'wx'})
  assert.equal(digest(readFileSync(path,'utf8')),digest(html))
  return {path,hash:digest(html),points:entries.length}
}
if(import.meta.main)console.log(report(parseArgs({options:{verify:{type:'boolean'}}}).values))
