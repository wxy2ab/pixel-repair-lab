// Read-only comparison of the six complete independent runs. No model
// or scenario import is required and no result is replayed or selected.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir=new URL('../training/mistvale/q-v5/',import.meta.url)
const read=name=>JSON.parse(readFileSync(new URL(name+'.json',dir),'utf8'))
const groups={classic:'晨辉人族',tide:'潮汐海族',grove:'苔林精灵',forge:'熔炉矮人',sky:'云翼族',dusk:'暮影亡灵'}
const causes={leader:'领主阵亡',fort:'丢失主堡',quest:'任务失败',frozen:'冰裂',timeout:'超时',drowned:'撤离失败'}
const specs=[[9142026,'legacy','v6-legacy'],[7540319,'benchmark','v6-regression'],[16180339,'paired','v6-benchmark']]
const audits=[read('audit'),read('v6-audit')]
function load(file,k,seed){
  const result=read(file)
  assert.equal(result.difficulty,1)
  assert.equal(result.seed,seed)
  assert.equal(result.policySHA256,audits[k].policySHA256)
  assert.equal(result.modelSHA256,audits[k].modelSHA256)
  assert.equal(result.rows.length,72)
  return result.rows.map((row,i)=>{
    assert.equal(row.suite,Object.keys(groups)[Math.floor(i/12)])
    assert.equal(row.chapter,i%12+1)
    const a=row['v'+(k+5)]
    assert.equal(typeof a.won,'boolean')
    return {id:groups[row.suite]+' '+row.chapter+'《'+row.title.zh+'》',...a}
  })
}
const tally=(games,key)=>games.reduce((a,g)=>a+Number(g[key]),0)
const blocks=specs.map(([seed,...files])=>{
  const games=files.map((file,i)=>load(file,i,seed))
  for(let i=0;i<72;i++)assert.equal(games[0][i].id,games[1][i].id)
  return games
})
const lines=['# 同图同种子对照','',
  '按标准难度独立开局。每版每个种子各打 72 关，每关一次。第五版的新种子是 7540319，第六版的新种子是 16180339。其余为回归或对照。各组都已公开，不能将其作为未来版本的未知测试。','',
  '| 种子 | V5 胜场 | V6 胜场 | V5 大胜 | V6 大胜 | V5 阵亡 | V6 阵亡 | V6 赢回 | V6 丢失 |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|']
function totals(name,[a,b]){
  const gains=b.filter((g,i)=>g.won&&!a[i].won).length
  const losses=b.filter((g,i)=>!g.won&&a[i].won).length
  const cells=['won','decisive','casualties'].flatMap(k=>[tally(a,k),tally(b,k)])
  lines.push('| '+[name,...cells,gains,losses].join(' | ')+' |')
}
for(const [i,pair] of blocks.entries())totals(specs[i][0],pair)
totals('合计',[0,1].map(k=>blocks.flatMap(pair=>pair[k])))
lines.push('','## 三个种子都通过的关卡','',
  '| 种族 | V5 全胜关数 | V6 全胜关数 | V5 三次大胜 | V6 三次大胜 |',
  '|---|---:|---:|---:|---:|')
for(const [i,name] of [...Object.values(groups),'总计'].entries()){
  const cells=['won','decisive'].flatMap(key=>[0,1].map(k=>blocks[0][k].filter((_,j)=>
    (i===6||Math.floor(j/12)===i)&&blocks.every(pair=>pair[k][j][key])).length))
  lines.push('| '+[name,...cells].join(' | ')+' |')
}
lines.push('','## 至少一版未通过的对局','',
  '括号为终局回合。只列失利涉及的场次，两版都输的场次也保留。','',
  '| 种子 | 关卡 | V5 | V6 | V6 追加应急动作的回合 |','|---|---|---|---|---|')
const result=g=>(g.won?g.decisive?'大胜':'获胜':causes[g.reason]??g.reason)+'（'+g.rounds+'）'
for(const [i,[a,b]] of blocks.entries())for(const [j,g] of a.entries()){
  if(g.won&&b[j].won)continue
  const rounds=b[j].decisions.flatMap(([,v],r)=>v>=20?[r+1]:[]).join('、')
  lines.push('| '+[specs[i][0],g.id,result(g),result(b[j]),rounds||'无'].join(' | ')+' |')
}
const text=lines.join('\n')+'\n',file=new URL('comparison.md',dir)
if(process.argv[2]==='--write')writeFileSync(file,text)
else if(process.argv[2]==='--verify')assert.equal(readFileSync(file,'utf8').replaceAll('\r\n','\n'),text)
else console.log(text)
