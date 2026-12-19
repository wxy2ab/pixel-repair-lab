// Matched action audit. Keep half-open trace offsets, actual orders and
// hashes so that the first different decision can be inspected directly.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,verified,home} from './mistvale-evolution-cairn-arena.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {change} from './mistvale-evolution-cairn-retry.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
const source={
  compare:'645efcd1c1d267ca08f7e671b5971379c62358b517d45fb7408029e64fff4527',
  series:'46b4394875d55bb9b330a887e7a9f6d95760e2d10f25bd9847b2a859ed693db5',
  public:'5c51651bea50db16aec24e6880a7530630acefbc18d9ddd12f361d0dee69ec8a',
  confirm:'86e87527b1c212646e22c95b2f04dcddc31883e113ab44ffcc0e47b30aa23f95',
  price:'dfa5b9d565be052fe47ee417792206c9e26a40a121ee1d273e41b0e9da087ac5',
  league:'bbcb9c592f3b53896ba81fef0db94454a15e1ba719dda63f47c6f4f52ad66c8e'
}
const groups=[
  ['public','确认后突袭','突袭加护将','watch','shield','统一视野 · 对训练基线'],
  ['series','集结','加强护将','gather','brace','首组开发 · 旧模拟接口'],
  ['series','加强护将','守城鼓舞','brace','keep','首组开发 · 旧模拟接口'],
  ['price','不追加','额度 34','none','full','训练 · 实际动用储备的席位'],
  ['price','额度 12','额度 34','small','full','训练 · 实际动用储备的席位'],
  ['public','突袭加护将','守城鼓舞','shield','keep','统一视野 · 对训练基线'],
  ['league','V13.12','突袭加护将','base','shield','统一视野 · 对 V13.12'],
  ['league','突袭加护将','突袭加鼓舞','shield','fort','追加对照 · 对 V13.12'],
  ['league','守城鼓舞','突袭加鼓舞','keep','fort','追加对照 · 对 V13.12']
]
const M=native()
const texts={crystal:'水晶',gem:'宝石',metal:'金属',stone:'石料',wood:'木材',rally:'鼓舞',veil:'隐蔽',ward:'守护',
  infantry:'步兵',elixir:'疾风露',skyhorn:'号角',march:'行军',potion:'药剂',hawkbrew:'鹰眼药剂'}
export function describe(a){
  if(!a)return ''
  const name=k=>a.kind==='recruit'||a.kind==='bond'||a.op==='bond'?M.stats({type:k,side:0}).name.zh:
    (a.kind==='order'?M.commandTypes[k]?.zh:null)??M.skills[k]?.name?.zh??M.economy.courses[k]?.name?.zh??
    M.items[k]?.name?.zh??{market:'市场',forge:'锻造坊',mill:'磨坊',quarry:'采石场',sanctum:'圣堂',hall:'大厅',citadel:'城塞'}[k]??texts[k]??k
  const id=a.id==null?'':a.id+' 号'
  const key=a.type??a.item??a.key??a.order??a.skill??''
  const type={use:'使用',equip:'装备',order:'指挥',skill:'施放',recruit:'招募',train:'训练',craft:'制作',
    sell:'卖',buy:'买',build:'建造',upgrade:'升级',capital:'升级',levelHero:'英雄升级',bond:'结契',promote:'晋升'}
  if(a.kind==='end')return '结束回合'
  if(a.kind==='move')return id+'移至 ('+a.x+','+a.y+')'
  if(a.kind==='attack')return id+'攻击 '+a.target+' 号（武器 '+((a.attack??0)+1)+'）'
  return id+(type[a.op??a.kind]??(a.op??a.kind))+(a.amount?' '+a.amount+' 份':'')+name(key)+(a.target?' → '+a.target+' 号':'')
}
function open(name){
  const key=source[name],dir=join(home,name,key),plan=get(dir,'plan'),summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.deepEqual([digest(plan),summary.hash],[key,digest(rows)])
  return {dir,key,plan,rows}
}
export function compare(verify=false){
  const plan={source,groups,revision:version([import.meta.url])},key=digest(plan),dir=join(home,'diff',key)
  const db=Object.fromEntries(Object.keys(source).map(k=>[k,open(k)]))
  const sheet=[['组','批次','地图','席位','人数','迷雾','方案甲','方案乙','甲胜','乙胜','甲回合','乙回合','甲损兵','乙损兵','首次不同回合','此前共同指令数','甲动作','乙动作','甲证据','乙证据']]
  const outcome=r=>[r.win?1:r.timeout?-1:0,r.rounds,r.losses]
  const data=groups.map(([name,left,right,a,b,title])=>{
    const {plan,rows}=db[name]
    const list=rows.map(({i,index,seat,players,fog},j)=>{
      const task=plan.tasks?.[j],map=task?.map??plan.maps.find(t=>t.i===i)
      const pull=k=>{
        const d=k==='full'?{key:task.source,dir:join(home,'series',task.source)}:name==='public'&&k==='keep'?db.confirm:
          name==='league'&&['keep','fort'].includes(k)?db.compare:db[name]
        return verified(d.dir,d.key,map,k==='base'?null:seat,k==='full'?'brace':k)
      }
      const x=pull(a),y=pull(b)
      const l=x.one.data,r=y.one.data
      assert.equal(l.combat,r.combat)
      const f=change(l.trace,r.trace,seat),before=terminal(l,seat),after=terminal(r,seat)
      assert.equal(!f,before.hash===after.hash)
      const ref=k=>name==='public'&&k==='keep'?db.confirm.rows[j].results[k]:name==='league'?db.compare.rows[j].results[k]:name==='price'?rows[j][k]:rows[j].results[k]
      assert.deepEqual([before,after],[ref(a),ref(b)])
      const round=f?.round??0,offset=f?.offset??l.trace.length,one=describe(f?.before),two=describe(f?.after)
      sheet.push([title,index,i,seat,players,fog,left,right,+before.win,+after.win,before.rounds,after.rounds,before.losses,after.losses,
        round||'',offset,one,two,x.link,y.link])
      return [i,seat,players,fog,index,...outcome(before),...outcome(after),round,offset,one,two]
    })
    return {left,right,title,list}
  })
  write(dir,'plan',plan,verify)
  write(dir,'data',data,verify)
  const csv=table(dir,'compare',sheet.map(row=>row.map(v=>String(v).replaceAll(',','，'))),verify)
  const summary={key,n:sheet.length-1,hash:digest(data),csv}
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)compare(process.argv.includes('--verify'))
