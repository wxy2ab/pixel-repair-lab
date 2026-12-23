import {clamp, log, tr} from './core.js'
import {holders, localRecord, stats, importLoss} from './politics-shared.js'

// Keep prose outside saved worlds. Each authored arc has two decisions and
// a different return letter depending on the first decision.
export const chronicles = {}
const lives = {}
export const biography = (s,id) => tr(s,...(chronicles[id]?.life || lives[id] || ['','']))
export const featured = id => Object.hasOwn(chronicles,id)
const fieldNames = {
  cash:['文','coins'],grain:['粮','grain'],wood:['木','timber'],iron:['铁','iron'],stone:['石','stone'],goods:['商品','goods'],
  horse:['马','horses'],science:['研究','research'],rep:['信誉','reputation'],loyalty:['忠诚','loyalty'],command:['统率','command'],
  intellect:['智谋','wisdom'],might:['武力','might'],politics:['政治','politics'],charm:['魅力','charm'],
  health:['健康','health'],order:['治安','order'],approval:['民心','approval']
}
const values=(s,delta)=>Object.entries(delta).map(([k,n])=>tr(s,...fieldNames[k])+' '+(n>=0?'+':'−')+Math.abs(n)).join(' · ')
const owned=(s,p)=>p && p.owner===s.player && s.cities[p.city]?.owner===s.player && holders(p)
const source=(s,p,k)=>stats.includes(k)||k==='loyalty'?p:['cash','science','rep'].includes(k)?s.factions[p.owner]:s.cities[p.city]
// Preview and settle the same gains, including innate growth under equipment.
function adjusted(s,p,delta){
  return Object.fromEntries(Object.entries(delta).map(([k,n])=>{
    if(n<0)return [k,n]
    const natural=source(s,p,k)[k]-(stats.includes(k)?p.gearBonus?.[k]||0:0)
    const max=stats.includes(k)||['approval','order','health','rep','loyalty'].includes(k)?100:k==='science'?999:Number.MAX_SAFE_INTEGER
    return [k,clamp(max-natural,0,n)]
  }))
}

export function initHeroes(s) {
  s.heroes??={active:[],progress:{}}
}
export function validateHeroes(s){
  const check=ok=>{if(!ok)throw Error('人物列传存档无效 / Invalid chronicle')}
  const h=s.heroes
  const validMonth=n=>Number.isSafeInteger(n)&&n>0&&n<=s.month
  check(Array.isArray(h?.active)&&h.active.length<=2&&h.progress&&typeof h.progress==='object'&&!Array.isArray(h.progress))
  const ids=new Set()
  for(const [id,r] of Object.entries(h.progress)){
    check(featured(id)&&s.people[id]&&validMonth(r?.since))
    check([undefined,'expired','complete'].includes(r.closed))
    if(r.first!==undefined)check([0,1].includes(r.first)&&validMonth(r.firstMonth)&&r.firstMonth>r.since&&r.next===r.firstMonth+3)
    else check(r.next===undefined&&r.firstMonth===undefined)
    if(r.closed==='complete')check([0,1].includes(r.second)&&validMonth(r.secondMonth)&&r.secondMonth>=r.next)
    else check(r.second===undefined&&r.secondMonth===undefined)
  }
  for(const x of h.active){
    const r=h.progress[x?.id]
    check(r&&featured(x.id)&&!r.closed&&!ids.has(x.id)&&x.step===(r.first==null?0:1))
    check(Number.isSafeInteger(x.expires)&&x.expires>=s.month&&x.expires<=s.month+2)
    ids.add(x.id)
  }
  for(const p of Object.values(s.people))if(p.storyBonus!==undefined){
    check(featured(p.id)&&p.storyBonus&&typeof p.storyBonus==='object'&&!Array.isArray(p.storyBonus))
    for(const [key,value] of Object.entries(p.storyBonus))
      check(stats.includes(key)&&Number.isSafeInteger(value)&&value>=0&&value<=8&&p[key]>=value)
  }
  return true
}
export function openHeroes(s) {
  initHeroes(s)
  if(s.auto||s.testing)return
  const h=s.heroes
  h.active=h.active.filter(x=>owned(s,s.people[x.id])&&x.expires>=s.month)
  for(const id of Object.keys(chronicles)){
    if(!owned(s,s.people[id]))continue
    h.progress[id]??={since:s.month}
  }
  // Prioritize a continuation over a new request. Keep an opening between
  // new arcs so inheriting several officers does not flood the council.
  const next=Object.entries(h.progress).filter(([id,r])=>
    !r.closed&&owned(s,s.people[id])&&!h.active.some(v=>v.id===id)&&
    s.month>=(r.next??r.since+(s.people[id].role==='general'?3:1))).sort((a,b)=>
      Number(b[1].first!=null)-Number(a[1].first!=null)||a[1].since-b[1].since||a[0].localeCompare(b[0]))[0]
  if(!next||h.active.length>=2)return
  const [id,r]=next,step=r.first==null?0:1,p=s.people[id]
  h.active.push({id,step,expires:s.month+2})
  const title=chronicles[id].parts[step].title
  log(s,p.zh+' 来书《'+title[0]+'》，可在人才页答复。',p.en+' sent “'+title[1]+'”. Reply in Court.',s.player,p.city)
}
export function endHeroes(s){
  if(!s.heroes)return
  const h=s.heroes
  h.active=h.active.filter(x=>{
    const p=s.people[x.id]
    if(!owned(s,p))return false
    if(x.expires>s.month)return true
    h.progress[x.id].closed='expired'
    const title=chronicles[x.id].parts[x.step].title
    localRecord(p,s.month,'《'+title[0]+'》未复，事已搁置。',title[1]+' went unanswered.')
    log(s,p.zh+' 的来信已过期。',p.en+' received no reply.',p.owner,p.city)
    return false
  })
}
export const heroInbox=s=>s.heroes?.active.filter(x=>owned(s,s.people[x.id])).length||0
// Permanent advancement first displaces any worn bonus above the 100 cap.
// Removing equipment must not undo a promotion earned while wearing it.
export function permanentGain(p,k,n){
  const natural=p[k]-(p.gearBonus?.[k]||0)
  const gain=Math.min(n,100-natural)
  p[k]=Math.min(100,p[k]+gain)
  if(p.gearBonus)p.gearBonus[k]=p[k]-natural-gain
  return gain
}
export function letter(s,id){
  const x=s.heroes?.active.find(a=>a.id===id),p=s.people[id]
  if(!x||!owned(s,p)||!featured(id)||x.expires<s.month)return
  const part=chronicles[id].parts[x.step]
  const body=x.step?part.body[s.heroes.progress[id].first]:part.body
  return {...x,title:tr(s,...part.title),body:tr(s,...body),options:part.options.map(([zh,en,delta])=>({
    label:tr(s,zh,en),detail:values(s,adjusted(s,p,delta)),affordable:Object.entries(delta).every(([k,n])=>n>=0||source(s,p,k)[k]>=-n)
  }))}
}
export function heroOrder(s,o){
  const x=letter(s,o.id),p=s.people[o.id]
  if(o.type!=='politics.hero'||!x||o.step!==x.step||![0,1].includes(o.pick)||o.city!==p.city)
    return tr(s,'来信或驻地已变，请重选。','The letter or post has changed.')
  if(!x.options[o.pick].affordable)return tr(s,'钱粮物资不足。','Insufficient resources.')
  const [zh,en,effects]=chronicles[p.id].parts[x.step].options[o.pick]
  const delta=adjusted(s,p,effects)
  const r=s.heroes.progress[p.id]
  for(const [k,n] of Object.entries(delta)){
    const owner=source(s,p,k)
    if(stats.includes(k)){
      const bonus=p.storyBonus??={}
      const gained=permanentGain(p,k,n)
      bonus[k]=(bonus[k]||0)+gained
    }else{
      if(n<0&&owner===s.cities[p.city])importLoss(owner,k,-n)
      owner[k]+=n
    }
  }
  if(!x.step)Object.assign(r,{first:o.pick,firstMonth:s.month,next:s.month+3})
  else Object.assign(r,{second:o.pick,secondMonth:s.month,closed:'complete'})
  s.heroes.active=s.heroes.active.filter(v=>v.id!==p.id)
  const part=chronicles[p.id].parts[x.step],a=part.title[0]+' · '+zh,b=part.title[1]+' · '+en
  localRecord(p,s.month,a,b)
  log(s,p.zh+'《'+a+'》 '+values({lang:'zh'},delta),p.en+' · '+b+' · '+values({lang:'en'},delta),p.owner,p.city)
}

// ID, biography, first letter and choices, then follow-up variants and choices.
function arc(id,life,title,body,a,b,second,ifA,ifB,c,d){
  chronicles[id]={life,parts:[{title,body,options:[a,b]},{title:second,body:[ifA,ifB],options:[c,d]}]}
}

arc('P001',
 ['沈砚少年替临川船户记账，父亲在一次开仓赈灾后背上了亏空的罪名。二十岁那年，他挨户寻回领粮木契，为父洗雪。做了太守，他仍随身带着那本被江水泡皱的旧账。','Shen Yan kept books on the Linchuan wharves. His father opened the granaries during a flood and was accused of theft. At twenty Shen cleared him by collecting wooden receipts door to door. He still carries the waterlogged ledger.'],
 ['水底残契','Tokens from the river'],
 ['修堤人挖出半箱粮契。三十户船工声称当年未领赈粮，城中却只剩半册名簿。','Dike workers found half a chest of grain tokens. Thirty families say they received nothing. Half the register is missing.'],
 ['按契补发','Honor the tokens',{grain:-180,approval:3,loyalty:3}],
 ['召船工对簿','Hear the boatmen',{order:1,intellect:1}],
 ['账外之人','Names in the margin'],
 ['领粮的船工捐回几袋稻种，想在仓旁开办识字堂。','The boatmen returned sacks of seed for a school beside the granary.'],
 ['几户人家从未列入旧册。船工提议，往后每条船都备一册副账。','Several families were never registered. The boatmen want a duplicate ledger on every vessel.'],
 ['刊印簿册，教人识字','Print primers and ledgers',{cash:-160,science:5,politics:2}],
 ['设每月公议日','Hold monthly hearings',{rep:2,charm:1}])

arc('P002',
 ['邵衡出身临川渡卒之家。十七岁随父护送逃难百姓，渡船超载时他解下甲胄，攀着船舷游过了整条江。领兵后他在每面盾牌背后都刻下渡口及最近一处高地的方位。','Shao Heng grew up at a ferry. At seventeen he stripped off his armor and swam beside an overloaded refugee boat. As a commander he marks the nearest landing and high ground on the back of every shield.'],
 ['系在腰间的绳','A rope around the waist'],
 ['江雾吞了巡船，驻军有人执意泅渡找回失散同袍。邵衡想起父亲教的绳结。','A patrol vanished in the mist. Soldiers are ready to swim after it. Shao recalls a knot his father taught him.'],
 ['拆木排结浮索','Rig a floating lifeline',{wood:-25,command:2,loyalty:2}],
 ['岸边点灯引航','Signal from shore',{order:2}],
 ['归舟','The homebound boat'],
 ['巡船循绳归来，带回一群迷路的采莲人。军民争着学习结绳。','The rope guided the patrol home with a group of stranded lotus pickers. Everyone wants lessons in knot tying.'],
 ['巡船寻灯入港。掌灯人要求留一队常年守夜，但船户更愿自己轮值。','The patrol followed the lights home. The watch wants a regular night crew. Boatmen volunteer for the duty.'],
 ['编练水上救援队','Train a rescue crew',{cash:-120,health:4,command:2}],
 ['船户自守，官军巡查','Let boatmen take turns',{approval:2,might:2}])

arc('P010',
 ['郭允修出身安陵驿家，从小替南来北往的行旅念家书。他曾带着一份停兵文书困在城外三日，见两军隔着空壕互借水桶。此后每次谈判，他总先问双方人马在哪里取水。','Guo Yunxiu read letters aloud to travelers at the Anling post house. Once stranded between two armies with a truce in hand, he watched enemies share a bucket across a ditch. He now opens negotiations by asking where both sides draw water.'],
 ['一井两印','Two seals on one well'],
 ['两村各有官凭，都说古井归自家。井边的石槽上恰刻着两枚不同的旧印。','Two villages claim a well. The old trough bears both their seals.'],
 ['另凿一池分流','Dig a second cistern',{stone:-26,health:3,loyalty:3}],
 ['各用半日','Split the day',{charm:1,order:1}],
 ['凿石为盟','A covenant in stone'],
 ['新池蓄满，远来的驿马也有水喝。驿吏想替两村立一块公约碑。','The new pool supplies even the post horses. A clerk offers to carve a charter for both villages.'],
 ['两村按时交接水桶已有三月，邻村也想请郭允修主持分水。','The villages have handed over the bucket on time for three months. Their neighbors now seek the same terms.'],
 ['立约并邀乡老见证','Invite elders to seal a charter',{cash:-150,rep:4,charm:2}],
 ['将分水法收入县志','Record the arrangement',{science:3,politics:1}])

arc('P011',
 ['裴直年少时在安陵城门验符，因拒放一辆权贵的空车，被罚去驿道拾石。那条路后来修得极平，军中粮车每夜可多走十里。裴直升任驻将之后，还会清早出门亲手量车辙。','As a gate guard, Pei Zhi once stopped a noble cart and was sent to clear stones from the post road. The smoother road let supply wagons cover ten extra li each night. Even as a general he walks the ruts at dawn.'],
 ['空车过关','The empty wagon'],
 ['有人持旧令过关，空车车辙却深过粮车。拆开车板可能耽误整队商旅。','An empty wagon with an old pass cuts deeper ruts than a grain cart. A full inspection will delay the caravan.'],
 ['封路拆车，补偿商户','Compensate traders and inspect',{cash:-100,order:4,intellect:1}],
 ['换马跟踪','Shadow the wagon',{might:1,loyalty:2}],
 ['夹层中的路引','Passes under the floor'],
 ['车底藏着伪造的路引。守卒发现每张路引的印泥都来自同一处驿亭。','Forged passes below the floorboards all carry clay from one station.'],
 ['轻骑跟到废弃驿亭，搜出整箱伪印。有人提议将计就计。','Scouts followed the wagon to an abandoned station full of forged seals. An officer proposes a sting.'],
 ['换发双联关符','Issue paired passes',{goods:-10,command:3,order:2}],
 ['留人暗查伪印','Investigate quietly',{intellect:2,rep:1}])

arc('P019',
 ['萧巡的母亲替牧人记马谱。他在朔原学会的第一个字是母马额上的烙印。遇上连年雪灾，他将自家马群分给失去牲畜的边户。如今每逢冬日，仍有牧人牵来新驹，指认当年的血脉。','Xiao Xun learned to read from the brands in his mother’s herd book. In the years of deep snow he divided the family herd among ruined households. Each winter a herder still brings a foal and points out its lineage.'],
 ['旧烙新驹','Foals of the old brand'],
 ['旧部牵来一批瘦马报恩，草场却已见底。养在城内得动用官粮。','Herders offer a thin string of horses in gratitude. The pasture is bare. Keeping them requires public grain.'],
 ['入厩喂养','Feed them in town',{grain:-180,horse:6,loyalty:2}],
 ['寄牧村中','Foster the herd',{approval:2}],
 ['母马归途','Where mares return'],
 ['老牝马总向城北嘶鸣。循蹄印寻去，竟见冰下有一股温泉。','An old mare kept calling northward. Its tracks led to a warm spring under the ice.'],
 ['村中牧童画出过冬的避风谷，想让官府承认各家的轮牧界线。','A herder mapped a sheltered winter valley and asks the prefecture to recognize grazing rights.'],
 ['立界护牧','Survey the pasture',{wood:-20,politics:3,order:2}],
 ['让老牧人带队巡边','Recruit veteran riders',{command:2,horse:2}])

arc('P020',
 ['倪骏从未赢过朔原秋赛。十六岁时他在终点前折回，救起一名摔伤的对手。那人后来成为他的副手，替他记下每匹军马跑到第几里会换气。倪骏擅用疲马引敌，总能留出一队生力军。','Ni Jun never won the autumn race. At sixteen he turned back just before the finish to help a fallen rival. The rider became his deputy and timed every horse in the company. Ni uses tired mounts as decoys and keeps a fresh reserve.'],
 ['折返的骑手','The rider who returned'],
 ['试骑途中，一名小校擅自离队去救摔倒的同乡。军法官等候处置。','A junior rider left formation to save a fallen friend. The provost is waiting.'],
 ['赏其救人，补练队列','Reward the rescue and retrain',{cash:-120,loyalty:5,command:2}],
 ['照章罚勤，准探病','Assign duty and allow visits',{order:2}],
 ['两骑一伍','Riding in pairs'],
 ['补练时，两骑相互掩护比独骑快了半程。小校想把这一法教给全军。','Paired riders covered the practice course in record time. The officer asks to teach the maneuver.'],
 ['罚勤的小校夜里编成一套双骑互救手势，副将已经试过。','On night duty the rider devised hand signs for paired rescues. The deputy has tested them.'],
 ['制轻鞍演练','Drill with light saddles',{iron:-8,command:2,might:3}],
 ['先绘图传授','Illustrate the drill',{science:3,intellect:1}])

arc('P028',
 ['杜穗生在江陵粮仓旁。幼年一场大水冲散家人，她靠辨认麻袋上的仓号，沿着赈粮船找回了胞兄。掌管江陵以后，她把仓单写成连不识字的孩子也看得懂的谷穗图案。','Du Sui grew up beside the Jiangling granaries. After a flood separated the family, she followed the marks on relief sacks back to her brother. Her new warehouse tickets use pictures of grain that even children can read.'],
 ['画穗的仓单','Grain on a ticket'],
 ['旧仓单遭水泡烂，仓卒不敢放粮。几个孩子凭图案认出了自家份额。','Soaked tickets have halted distribution. Children recognize their families’ shares by the drawings.'],
 ['先按图放粮','Honor the drawings',{grain:-150,approval:4,loyalty:3}],
 ['挨户重开仓单','Reissue tickets door to door',{politics:1}],
 ['纸上的丰年','Harvest on paper'],
 ['先领粮的人家补齐了手印，杜穗却发现几户人家始终没有来。','Recipients returned to sign the rolls, but several households are missing.'],
 ['重抄后的名册少了几户。杜穗顺着旧仓号找到江心一处小洲。','The new register is short several families. Du traced their old warehouse marks to an islet.'],
 ['划船巡诊送粮','Send grain and a healer',{grain:-90,health:5,rep:2}],
 ['增设江心粮簿','Add a register for the islet',{politics:2,approval:1}])

arc('P029',
 ['谭坚出身江陵补船匠，听敲击声便能辨出船底哪块板将烂。水寨遇袭时，他把沉船锯开，钉成可随水位升降的木栅。每逢新兵入营，谭坚都先递一把木槌给他们。','Tan Jian learned to find rot by tapping the hulls he repaired in Jiangling. During a raid he built a floating barrier from wreckage. Every new recruit in his camp is handed a wooden mallet.'],
 ['空响','A hollow sound'],
 ['水门外的旧栅传来空响。若全拆换新，今夜江防便要靠巡船。','The water gate sounds hollow. Replacing it will leave only patrol boats on guard tonight.'],
 ['更换浮栅','Replace the barrier',{wood:-30,order:4,command:1}],
 ['夜间分段修补','Patch it section by section',{intellect:1}],
 ['藏钉的木槌','Nails in the mallet'],
 ['拆下的栅木里有同一批锈钉，工头承认偷换了官铁。','The dismantled boom is full of identical rusty nails. The foreman admits substituting cheap iron.'],
 ['巡修的新兵在锈钉上找到工坊的暗记，顺藤摸到一处私炉。','A recruit traced the mark on a rusty nail to a hidden forge.'],
 ['追缴私铁，整饬军器','Recover the iron',{iron:12,rep:1}],
 ['改用木榫，教营兵制栅','Train the ranks in joinery',{cash:-110,command:3,science:4}])

arc('P037',
 ['周棠曾随父亲往返海岛卖盐。海风吹哑了父亲的嗓子，她便刻了一架能让外乡人自己验量的木秤。多年后有人在临海码头认出这架秤，请她主持盐市。她至今留着父亲在秤杆上划的第一道刻痕。','Zhou Tang once helped sell salt on the islands. When sea wind robbed her father of his voice, she carved a scale that strangers could check themselves. Years later its distinctive markings earned her a seat at the salt exchange. Her father’s first notch still survives.'],
 ['缺掉的一两','The missing ounce'],
 ['岛商指控盐铺缺斤少两，铺主却拿出一架刻着周家名号的秤。','Islanders accuse a salt shop of short weights. The keeper produces a scale with the Zhou mark.'],
 ['回购旧秤统一校验','Buy back old scales',{cash:-140,rep:3,politics:1}],
 ['请客商当街复秤','Weigh again in public',{order:2}],
 ['父亲的刻痕','Her father’s notch'],
 ['回收的秤杆上多有一道假刻痕。老秤匠说这种错法可以用铜环避免。','Many scales show an extra notch. A craftsman proposes a brass ring to prevent tampering.'],
 ['复秤时盐铺主动退还差价。围观的船主想合资设一处公秤。','The keeper refunded the difference. Ship owners offer to finance a public scale.'],
 ['设公秤，教人辨伪','Open a public weighing house',{iron:-6,goods:18,politics:2}],
 ['请船主轮值','Rotate the ship owners',{cash:120,charm:1}])

arc('P038',
 ['邬封初任海哨时，曾把失火的渔船误报成来犯的战船。一夜惊扰了沿岸六村，他挨家登门赔礼。此后他与海上渔户约定，不论船籍，先举两盏白灯就是求救。','Wu Feng once mistook a burning fishing boat for a raider. The alarm roused six villages, and he apologized at every door. He later established a rescue signal for every ship on the coast, two white lanterns.'],
 ['两盏白灯','Two white lanterns'],
 ['无旗商船举白灯入湾，身后还拖着一条破损小舟。港吏怕有诈。','An unmarked vessel signals distress, towing a broken skiff. Port guards suspect a trap.'],
 ['拨物资迎救','Send relief supplies',{goods:-12,rep:3,loyalty:4}],
 ['引往外滩查验','Inspect at the outer shoal',{order:2}],
 ['海雾里的回音','An echo in the fog'],
 ['船中救出的舵工献上一幅暗礁图，请在险处设灯。','The rescued helmsman offers a chart of reefs and asks for warning lights.'],
 ['查验无误，船主却说浓雾里连白灯也看不见，愿捐铜钟一口。','The captain is cleared. White lights fail in thick fog, so the crew offers a bronze bell.'],
 ['筑信号台','Build a signal station',{wood:-22,order:3,command:3}],
 ['编录沿岸险情','Chart the dangers',{science:4,intellect:1}])

arc('P046',
 ['范禹在巴山驿道长大，祖父替行人摆渡，父亲替官府修关。两人曾为该先补一根桥柱还是先砌一段城墙争执整冬。范禹接掌府印那天，在关门上刻下了每户山民避险时该走的路。','Fan Yu grew up on a mountain post road. His grandfather ran a ferry, his father repaired forts. They spent one winter arguing over a bridge pier and a stretch of wall. Fan’s first act in office was to carve evacuation routes into the gate.'],
 ['桥下的裂缝','The cracked pier'],
 ['山雨冲裂桥柱，修城的石料还剩最后一车。关外赶集的乡民已在排队。','Rain split a pier. The last load of stone is destined for the gate, and villagers are waiting to cross.'],
 ['调城石补桥','Send stone to the bridge',{stone:-24,approval:4,loyalty:2}],
 ['临时开渡','Open a ferry',{order:1,charm:1}],
 ['山道同归','Paths through the pass'],
 ['修好桥后，乡民合力背来一车新石，要补上欠下的那段城墙。','Villagers crossed the repaired bridge with new stone for the gate.'],
 ['渡工发现一条贴崖小径，挑担人可绕过残桥。范禹想把它刻上关门。','Boatmen found a ledge that bypasses the bridge. Fan wants to add it to the gate map.'],
 ['征募山民整修关道','Hire mountain guides',{cash:-130,order:4,politics:3}],
 ['开通挑夫便道','Open the porters’ trail',{stone:16,rep:1}])

arc('P047',
 ['贺鸣是山中击鼓传讯人家的后代。他能听出谷底转过几次的回声，也知道哪一声鼓会惊动崖上的碎石。初领兵时，他只用三面战鼓便将被困的百余名樵夫引出了浓雾。','He Ming comes from a family of signal drummers. He can count the echoes in a valley and knows which beats loosen stones. In his first command he led a hundred woodcutters out of a fog bank using only three drums.'],
 ['第四面鼓','The fourth drum'],
 ['三座烽台依次回鼓，今夜却多响了一声。山下的粮队明早就要出发。','Three towers answered the signal tonight, followed by a fourth drum. A grain caravan leaves at dawn.'],
 ['备粮派人越岭','Provision a ridge patrol',{grain:-90,intellect:2,order:2}],
 ['换一套鼓点试探','Test a new drum pattern',{command:1}],
 ['空谷传声','The valley answers'],
 ['巡卒带回一个被山洪困住的鼓手。他一直守着废烽台，等人来救。','The patrol found a stranded drummer signaling from an abandoned tower.'],
 ['新鼓点换来一段旧曲。失联多年的山寨守军仍记得贺家家传的节拍。','The new rhythm drew an old tune in reply. A forgotten garrison still remembers the family code.'],
 ['重设山哨，编练鼓手','Reopen the tower',{wood:-20,command:3,might:2}],
 ['传授乡民报险鼓谱','Teach the warning song',{approval:2,science:2}])

arc('P003',
 ['夏知微在临川替木匠抄图谋生。一次暴雨冲走丈量用的竹竿，她凭岸边石阶的水痕算出前夜水位。如今她把这些办法记成小册，遇到看不懂的学徒，便带去河边再量一遍。','Xia Zhiwei copied plans for carpenters in Linchuan. When a flood washed the measuring poles away, she reconstructed the water level from stains on the steps. She now leads puzzled apprentices to the river to check her booklet against the water.'],
 ['量水记','Water marks'],
 ['旧时刻在堤上的水尺已经模糊，夏知微想带学徒在河岸设一排新尺。','The levee gauge has faded. Xia offers to train apprentices to set up a row of new gauges.'],
 ['拨石刻尺','Carve stone gauges',{stone:-15,science:4,loyalty:3}],
 ['借船作浮标','Borrow boats as markers',{intellect:1}],
 ['水痕的误差','A small discrepancy'],
 ['最上游的水尺每天多出一寸。学徒溯流而上，找到一段淤塞的分渠。','An upstream gauge reads an inch high each day. A student found a blocked canal.'],
 ['一条系船绳频频绷断，原来水下积木堵塞了河口。','A mooring keeps snapping. The students found timber blocking a channel.'],
 ['雇人清淤，立册留图','Dredge and chart the canal',{cash:-170,grain:230,politics:2}],
 ['让学徒拆解浮标研究','Study the markers',{science:4,intellect:2}])

arc('P018',
 ['唐素在南桥给商队写契书，先学会了三种方言，再学会用一根绳子打结记数。两支商队为渡资动刀那天，她凭绳结查清双方各多交了一回钱。后来每逢争议，渡头都有人喊她来解结。','Tang Su drew contracts at Nanqiao. She learned three dialects and a tally system of knots. When two caravans drew blades over ferry fees, her cord proved both had paid twice. The dock still sends for her whenever a knot needs untying.'],
 ['绳结作证','Witness in a knot'],
 ['一根绳索上有两种记号，运夫和船工都坚持应先领工钱。','A cord bears two sets of marks. Porters and sailors both claim the first wages.'],
 ['垫钱各发一半','Advance half wages',{cash:-100,charm:2,approval:2}],
 ['请老渡工辨结','Ask a retired ferryman',{order:1,intellect:1}],
 ['谁解最后一结','The final knot'],
 ['两行人联名送还垫款，请唐素替他们定一份共同用的契。','Both crews return the advance and ask for a common contract.'],
 ['老渡工说最后一个结要两边同时拉开，才算货讫钱清。','The last knot can only be undone when both crews pull together.'],
 ['推行双签交割','Require two signatures',{goods:-8,rep:3,politics:2}],
 ['开设纠纷公堂','Mediate at the dock',{charm:1,order:3}])

arc('P021',
 ['燕芜小的时候和牧犬同宿，能从断草的朝向判断马群去路。有一年马贼袭营，她在逆风处抖开一匹响绸，惊得群马沿旧路跑回。自此她的马鞍上一直系着那段褪色的绸子。','Yan Wu grew up beside sheepdogs and reads a herd’s trail in broken grass. During a raid she snapped a length of silk upwind and sent the stolen herd galloping home. The faded strip still hangs from her saddle.'],
 ['风吹旧绸','Silk in the wind'],
 ['马商认出燕芜鞍边的旧绸，邀她帮忙找回走失的母马。','A trader recognizes Yan’s silk and asks for help finding a missing mare.'],
 ['拨草料沿途诱马','Lay a trail of fodder',{grain:-80,horse:3,loyalty:3}],
 ['让牧犬寻路','Trust the dogs',{might:1}],
 ['荒坡蹄印','Tracks on the hillside'],
 ['母马领回了一群野马。燕芜发现它们能踩着细碎石路翻越陡坡。','The mare returned with wild horses sure-footed on the steepest slopes.'],
 ['牧犬把人带到隐蔽的马圈。守圈人愿献出翻越陡坡的马道。','The dogs led to a hidden corral. Its keeper offers to reveal a trail through the hills.'],
 ['配鞍驯马','Fit saddles and train',{iron:-6,might:3,command:2}],
 ['绘出小道编入军图','Map the trail',{science:3,command:1}])

arc('P048',
 ['侯澄曾在巴山守过七年孤寨。军中缺墨时，他便捡起灶底的木炭，逐户写下供粮山民的名字。后来城府换了三次印，侯澄带着熏黑的竹片挨家送回了借粮。','Hou Cheng spent seven years in an isolated fort. Short of ink, he used charcoal to list every household that lent grain. Three changes of government later he was still carrying blackened slips from door to door to repay them.'],
 ['灶底竹牍','Charcoal on bamboo'],
 ['一名老妇持炭书来领粮，旧营却早已撤销。侯澄说认得那块竹片。','An elder presents a charcoal receipt from a disbanded camp. Hou recognizes the slip.'],
 ['照旧约还粮','Repay the old debt',{grain:-120,rep:2,loyalty:4}],
 ['让旧卒作证','Call veteran witnesses',{order:2}],
 ['寨中余粮','Stores of the old fort'],
 ['老妇道出山寨藏粮之处，愿让官军取回剩下的粮。','The elder reveals a hidden storeroom and offers its contents to the army.'],
 ['老兵们一一认过字迹，想起了废寨里还有半窖粮食。','The veterans recall a half-full cellar beneath the outpost.'],
 ['修窖作储粮点','Repair the cellar',{stone:-15,grain:230,command:2}],
 ['分与守寨旧部','Feed the veterans',{approval:2,command:1}])

// Brief lives for the remaining officers. IDs remain stable when territories change.
Object.assign(lives,{
  P004:['程望川走过新禾每道田埂，曾凭一块旧界石平息两姓三代的田讼。','Cheng Wangchuan settled a land dispute three generations old with a single boundary stone.'],
  P005:['章硕在春耕前收起营中战鼓，亲带军士替边户扶犁。','Zhang Shuo puts away the drums each spring and leads soldiers behind the plow.'],
  P006:['顾弦以一支响箭召齐三村猎户，赶走了偷牛的马贼。','Gu Xian rallied hunters from three villages with a whistling arrow to drive off cattle thieves.'],
  P007:['叶端将石津废弃的税亭改成学舍，渡童摇橹时也背得出数表。','Ye Duan turned an unused toll booth into a school where ferry children learned arithmetic.'],
  P008:['韦峤出身石津船户，擅在水落时布置可随潮升降的哨船。','Wei Qiao stations picket boats that rise and fall with the tide at Shijin.'],
  P009:['罗宜押运过十二趟稻种，凭风中的糠味便能识出霉粮。','Luo Yi can smell spoiled grain on the breeze after a dozen seed convoys.'],
  P012:['黄岳曾把自家两匹驮马借给追骑，随后徒步追上了队伍。','Huang Yue lent both packhorses to the cavalry and caught up on foot.'],
  P013:['方镜将铜山矿价刻在市门铜牌上，风雨无阻每日亲换。','Fang Jing replaces the market’s bronze ore-price plaque each morning, rain or shine.'],
  P014:['魏同会说山上矿工的土话，曾孤身入洞劝出受困的两队人。','Wei Tong used the miners’ dialect to talk two trapped crews out of a tunnel.'],
  P015:['祁言将弃矿坑改作蓄水池，教农户轮流开闸。','Qi Yan turned an abandoned pit into a reservoir and drew up a watering rota.'],
  P016:['卓延为南桥设计了能让运粮车和赶集人交错通行的单双日牌。','Zhuo Yan posted alternate crossing days for market crowds and supply carts at Nanqiao.'],
  P017:['陆骁曾骑马冲入漫过桥面的洪水，用长枪挑走堵水的断木。','Lu Xiao rode into a flooded crossing and pried loose the jammed timber with a lance.'],
  P022:['韩遇用破损粮斗教边户的孩子分辨种谷和口粮。','Han Yu uses cracked measures to teach border children to set seed grain aside.'],
  P023:['崔驰守榆关七个寒冬，记得每处背风的歇马地。','Cui Chi remembers every sheltered horse stop after seven winters at Yuguan.'],
  P024:['成晖曾向两支争山道的驼队各借一头牲口，亲自示范如何错身。','Cheng Hui borrowed a camel from each feuding caravan to demonstrate how to pass on the trail.'],
  P025:['石远替牧民重砌羊圈，首创遇狼时可向内合拢的双门。','Shi Yuan built double gates that swing inward to protect flocks from wolves.'],
  P026:['温粟拿军营多出的干草换来一整季耐寒麦种。','Wen Su bartered surplus hay for a season’s worth of hardy wheat seed.'],
  P027:['辛锐少年时曾独自赶着失散的牧群，沿北斗星走回苍牧。','Xin Rui followed the Dipper home to Cangmu with a scattered herd as a child.'],
  P030:['徐霁在江陵试制油纸内衬，让木桶运茶过江不再受潮。','Xu Ji lined tea barrels with oiled paper to keep the cargo dry on the crossing.'],
  P031:['林珩请柳溪篾匠编出可层层叠放的货筐，替商队省下半数驮马。','Lin Heng halved the packhorses needed for a caravan by commissioning stackable baskets.'],
  P032:['简晏在柳溪两岸办起春日舟赛，为争水的村庄定下轮灌先后。','Jian Yan founded a boat race to set irrigation turns between villages on opposite banks.'],
  P033:['陶青每年只留一垄试种新品，却把收成逐日写满三卷竹简。','Tao Qing fills three scrolls of observations on a single row of experimental crops.'],
  P034:['柳平在白沙盐田设公灶，年老盐工也能领到一份热饭。','Liu Ping opened a communal kitchen for retired workers on the Baisha salt flats.'],
  P035:['郑陌夜巡盐滩习惯赤足行走，凭沙温探出藏在浅水中的暗沟。','Zheng Mo patrols barefoot to locate hidden channels by the temperature of the sand.'],
  P036:['苏霜因在滩涂用芦席铺出一条进兵路，被盐民称作铺海将军。','Su Shuang earned the name Sea Paver for laying reed mats across the tidal flats for soldiers.'],
  P039:['白南乔曾请六家海商共饮一壶淡水，谈成了救援船只互认的约定。','Bai Nanqiao brought six captains together over fresh water to agree on rescue signals.'],
  P040:['潘筠召集珠湾三代船匠议事，把各家秘传的榫口统一成四种。','Pan Yun gathered three generations of shipwrights to standardize their joints into four designs.'],
  P041:['谢浪曾驾一艘卸空的货船，诱追兵驶入退潮的沙洲。','Xie Lang used an empty freighter to lure pursuers onto a shoal at ebb tide.'],
  P042:['蒋昭熟悉沿海灯号，曾扮货郎探明困住渔村的水盗巢穴。','Jiang Zhao posed as a peddler to locate raiders blockading a fishing village.'],
  P043:['董善教东堤的孩子从潮池水线预判涨潮，替渡头添了十几双眼睛。','Dong Shan taught children to read the tide pools and warn ferrymen of rising water.'],
  P044:['虞岑以渔获换来东堤第一批耐盐稻种，每年都向营中讲述此事。','Yu Cen traded fish for Dongdi’s first salt-tolerant rice and retells the tale each year.'],
  P045:['昌安把断裂的桨柄磨成木尺，交给新入行的修船学徒。','Chang An turns broken oars into rulers for apprentice boat repairers.'],
  P049:['于敦让山民在砍过的林地轮种豆麦，平息了樵夫与佃农的争执。','Yu Dun brokered peace by letting farmers plant beans and wheat on logged land.'],
  P050:['穆扬教新兵听木材开裂的声音，挑出经得住山雨的弓坯。','Mu Yang teaches recruits to listen for cracks when selecting bow staves for wet weather.'],
  P051:['钱宥靠几幅炭笔山图说服两处山寨共守一座林场。','Qian You used charcoal maps to persuade two strongholds to share a forest watch.'],
  P052:['孟津让空返的采石车捎回河泥，把城脚的碎石地垫成菜圃。','Meng Jin brought silt on empty quarry carts to turn rubble into gardens.'],
  P053:['庞绍自幼在赤岩搬石，能在乱石场一眼认出新翻的伏兵坑。','Pang Shao grew up hauling stone and can spot a fresh ambush pit among boulders.'],
  P054:['冯赫曾以采石锤砸断封门铁链，救下被山火围困的工户。','Feng He broke a gate chain with a quarry hammer to free families trapped by wildfire.'],
  P055:['梁涣定下广泽湖会上各船同挂芦花的规矩，免去争旗位的旧怨。','Liang Huan ended a feud over flag precedence by giving every boat the same reed pennant.'],
  P056:['倪简用芦苇扎成浮靶，让湖上弓手学会预判水流。','Ni Jian trains lake archers with drifting targets woven from reeds.'],
  P057:['秦瑾曾把水车拆成七件，带到偏远村中教人照样装配。','Qin Jin carried a waterwheel in seven pieces to teach villagers how to assemble it.'],
  P058:['费和招来弃舟上岸的渔家，教他们在湖口浅滩育秧。','Fei He taught fishing families to raise rice seedlings in the shallows at Hukou.'],
  P059:['吕腾少年时在湖心岛放哨，一根长篙便能越过三条窄船。','Lü Teng patrolled the lake islands and could vault three narrow boats with a pole.'],
  P060:['贾济在鱼市给各村轮流留出一排空摊，让晚到的渔船也能开市。','Jia Ji reserves stalls on rotation so even late boats can sell their catch.'],
  P061:['康正把家中粮秤挂在南浦市口，专供外地客商复验。','Kang Zheng hung a family scale at the market entrance for visiting traders to check weights.'],
  P062:['祝桓领兵借宿从不进民宅，常在打谷场替乡民修好篱笆。','Zhu Huan camps on threshing floors and mends fences in return for shelter.'],
  P063:['许荻率乡勇守过十里稻田，用稻草扎马骗退夜袭的盗匪。','Xu Di defended ten li of fields with straw horses that fooled raiders at night.'],
  P064:['邱蔚从旧铁炉的风眼悟出连排鼓风之法，收了九名孤儿做学徒。','Qiu Wei devised linked bellows from an old furnace vent and took nine orphans as apprentices.'],
  P065:['唐策把两军共用的山泉画进议和图里，换来三日平安汲水。','Tang Ce put a shared spring on the truce map and secured three days of safe water access.'],
  P066:['云松用矿山剩下的铁片换取谷种，在陇西试种第一片梯田。','Yun Song traded scrap iron for seed and planted the first terraces of Longxi.'],
  P067:['左漪在沙泉井边放置刻度漏壶，让过路驼队按时取水。','Zuo Yi placed a water clock by the Shaquan well to schedule caravan access.'],
  P068:['聂茂能在沙暴来临前辨认风向，凭一面长旗领骑队穿出荒原。','Nie Mao read an approaching dust storm and guided the riders clear with one long banner.'],
  P069:['阮风把驼铃拆作夜间警报，听声便知有几骑闯入草场。','Ruan Feng rigged camel bells to count riders entering the pasture at night.'],
  P070:['杨谨替栈亭商户划定木栈承重，重车从此分批过峡。','Yang Jin marked the load limit of the cliff road and staggered heavy carts through the gorge.'],
  P071:['葛岳曾背着受伤的传令卒攀过断栈，把调兵令按时送到谷底。','Ge Yue carried a wounded courier over a broken gallery to deliver orders on time.'],
  P072:['颜淑通晓峡口几处山寨的口音，能在宴席上替四方同时传话。','Yan Shu can interpret for four mountain villages at a single banquet.'],
  P073:['邹栋在辽川城北筑起防风土墙，把风口的荒地辟为麦田。','Zou Dong built an earthen windbreak and reclaimed wheat fields north of Liaochuan.'],
  P074:['卫磐守寒关时以冻土垒营，曾在一夜之间筑起两道矮墙。','Wei Pan once raised two low camp walls of frozen earth overnight.'],
  P075:['沈兰教边户用碎皮缝制种袋，袋口的纹样分辨谷物品类。','Shen Lan teaches frontier families to identify seed varieties by patterns on leather pouches.'],
  P076:['张瑟请矿山各家共铸一座铜钟，约定响钟时一同停工救险。','Zhang Se persuaded the mines to cast a common bell calling all crews to a rescue.'],
  P077:['邓池押送石料时总给归程留一辆车，专运南来的粮种。','Deng Chi reserves one wagon for southern grain seed on the return from each stone convoy.'],
  P078:['江绮曾隔谷射断盗匪牵马的绳索，让被抢的驮马自行归营。','Jiang Qi shot through a tether across the valley so stolen packhorses could return.'],
  P079:['孔远准许封河时以干鱼折粮，替渔阳几村渡过了漫长冬日。','Kong Yuan let villages pay in dried fish when the river froze for the winter.'],
  P080:['陈棣擅听冰裂，在冰面上用枝条标出能让军士通过的窄径。','Chen Di listens for cracking ice and marks safe crossings with twigs.'],
  P081:['阎璋给渔阳货船编了按水深装载的简表，搁浅的船少了一半。','Yan Zhang halved groundings with a simple guide to loading boats for different depths.'],

})

Object.assign(lives,{
  P083:['陆笙会吹十几种渡船号子，常用笙声招呼赶夜路的客商。','Lu Sheng plays a dozen ferry calls on a reed organ for traders traveling after dark.'],
  P084:['丁重随耕牛下田长大，骑在牛背上练就一手好箭法。','Ding Zhong learned archery while riding plow oxen between fields.'],
  P085:['闻雁每到春分就替新禾各户交换谷种，留下逐年的收成簿。','Wen Yan exchanges seed among Xinhe families at each equinox and records the resulting yields.'],
  P086:['郁衍在石津测过三年水深，夜里也能领轻舟穿过乱石。','Yu Yan sounded the channels of Shijin for three years and can navigate them in darkness.'],
  P087:['闵舟用淘汰的橹杆搭成可拆驳台，让小船也能直靠高岸。','Min Zhou built a portable landing from discarded oars for boats at high banks.'],
  P088:['齐旷曾为粮队断后，把两辆空车倒扣成临时盾墙。','Qi Kuang overturned two empty carts as a shield wall for the convoy rear guard.'],
  P090:['许砺常替矿队探路，曾用铁楔稳住险些坍塌的洞口。','Xu Li scouts for mining crews and once braced a collapsing entrance with iron wedges.'],
  P091:['纪兰舟在铜山收来碎矿分级炼制，替小炉户省去不少木炭。','Ji Lanzhou saves charcoal for small furnaces by sorting ore fragments before smelting.'],
  P092:['乔飞鸿年少撑船，学会用一杆竹篙挑开水盗的钩索。','Qiao Feihong learned to knock away raiders’ grappling hooks with a bamboo punt pole.'],
  P093:['屈简将桥市纷争写成短短四条规矩，刻在每张摊牌背后。','Qu Jian distilled market disputes into four rules carved on the back of each stall permit.'],
  P095:['申芷懂得在背风坡积雪保墒，开春牧草总比旁人早发十日。','Shen Zhi banks snow on sheltered slopes to bring pasture grass up ten days early.'],
  P096:['霍山行曾连守三处雪口，把冻僵的哨卒一个个背回榆关。','Huo Shanxing carried frozen sentries home one by one after guarding three snowy passes.'],
  P097:['温行简走过群山里的盐道，能凭一块茶砖谈妥全队借宿。','Wen Xingjian can secure lodging for a salt caravan with one brick of tea.'],
  P098:['焦远习惯清晨和牧马一同长跑，战马受惊也能徒步追回。','Jiao Yuan runs with the herd at dawn and can catch a frightened horse on foot.'],
  P099:['朴弦替牧户织出轻便草袋，让冬草能多存半季。','Piao Xian weaves airy sacks that keep winter fodder fresh for another half season.'],
  P100:['邵陵沿江巡查粮仓时，凭一枚倒钉识破了假装送货的盗船。','Shao Ling spotted a raider posing as a supplier by one reversed nail on its hull.'],
  P102:['游弘常带猎户钻进柳丛，以三声鸟鸣约定侧翼进兵时机。','You Hong leads hunters through willows and signals a flank attack with three bird calls.'],
  P103:['滕牧以一张竹排作流动诊铺，往返柳溪两岸替人接骨。','Teng Mu runs a floating clinic on a bamboo raft and sets bones on both banks.'],
  P104:['迟岸在白沙守过盐仓，长刀扬起的白沙曾让盗匪看不清退路。','Chi An blinded raiders with a sweep of white sand while defending the salt sheds.'],
  P105:['容初替孤身出海的船户保管家书，约定逾期未归才拆封。','Rong Chu holds sealed letters from sailors with instructions to open them only if they are overdue.'],
  P106:['熊定潮曾在风浪里调转整支船队，借回流绕到海盗背后。','Xiong Dingchao turned a convoy in rough water and followed an eddy behind the pirates.'],
  P108:['孟莺能辨船壳上的裂纹，曾让漏水的战船贴着浅滩平安归港。','Meng Ying read a cracked hull and guided a leaking warship home along a sandbar.'],
  P109:['纪云桅造的缩尺帆船能演示不同风向下的转帆次序。','Ji Yunwei builds model ships to demonstrate the sequence of sail changes in shifting winds.'],
  P110:['谈玖年少时拉纤练出臂力，能把落水的骑兵连甲拖上岸。','Tan Jiu learned to haul barges and can pull a rider ashore in full armor.'],
  P111:['翁朔以空陶罐标出潮水高度，帮东堤菜农避开返盐的田地。','Weng Shuo marks high water with empty pots so gardeners can avoid salt-damaged soil.'],
  P113:['巴雨在山道设下茶棚，替隔岭不相往来的两寨传了三年口信。','Ba Yu carried messages between estranged hill forts for three years from a roadside tea shelter.'],
  P114:['冉鹰跟随鹰影辨认山脊风向，擅长选择顺风放箭的高地。','Ran Ying reads the wind from circling hawks to pick high ground for archers.'],
  P115:['许听松在伐木册上逐株勾记，定下每伐一株须补栽两株的规矩。','Xu Tingsong keeps the timber rolls and requires two saplings for every tree cut.'],
  P116:['连虎曾在暴雨中用身子顶住倾倒的石车，救下车后的学徒。','Lian Hu braced a tipping stone cart in the rain to save the apprentice behind it.'],
  P117:['牟文用细绳和墨线为采石场定尺，省下了二次切削的工夫。','Mu Wen introduced string gauges and ink lines so quarry blocks needed only one cut.'],
  P118:['狄澜熟知广泽湖底沙脊，常将小舟藏在水鸟聚集的芦苇荡。','Di Lan knows the sand ridges of Guangze and hides skiffs in reeds among the waterfowl.'],
  P119:['江月白在花船上替各埠说合生意，善把讨价还价唱进小曲。','Jiang Yuebai turns negotiations between lake ports into songs aboard festival boats.'],
  P120:['沈缨曾将浮木连成护栏，为沉船上的老弱辟出逃生水道。','Shen Ying joined driftwood into a floating rail to guide families from a sinking boat.'],
  P121:['俞澍让运粮人按船底吃水换算载重，堵住了码头虚报的漏洞。','Yu Shu checks cargo against a vessel’s draft to expose false grain manifests.'],
  P122:['关磬敲石为号，把守田的乡勇练成能在夜里换阵的队伍。','Guan Qing taught field guards to change formation at night to the sound of struck stones.'],
  P123:['叶庭每年请南浦最老的农人讲授节气，再把口诀抄给孩子。','Ye Ting invites Nanpu elders to teach the farming calendar and copies their rhymes for children.'],
  P124:['薛烈曾背着折断的铁门抵挡箭雨，护矿工撤出山口。','Xue Lie carried a broken iron gate against a hail of arrows to cover retreating miners.'],
  P125:['张挽月替陇西马帮传译，靠一幅星图辨明两支商队的行程。','Zhang Wanyue interprets for muleteers and used a star chart to reconcile two caravan accounts.'],
  P126:['武迟善以慢步骑阵诱敌追击，等对方奔马疲乏再反身合围。','Wu Chi draws a pursuit at a slow canter and wheels round when the enemy horses tire.'],
  P127:['池夙在沙泉铺设埋入沙下的陶水槽，送水途中损耗大减。','Chi Su buried ceramic channels at Shaquan to reduce water lost in transit.'],
  P128:['高雪岭用山羊铃声掩护哨兵换岗，守住过无人敢走的绝壁。','Gao Xueling masked watch changes with goat bells while guarding an exposed cliff.'],
  P129:['乐工将折损的栈板制成小桥模型，专教新匠识别危险的受力点。','Yue Gong makes bridge models from broken planks to teach apprentices where timber fails.'],
  P130:['石逢春利用冻河抄近道，带一队步卒抢先堵住了逃骑。','Shi Fengchun led infantry across a frozen river to intercept fleeing cavalry.'],
  P131:['鲍和教辽川人合用一座越冬菜窖，出入都凭对半剖开的木签。','Bao He organized a shared winter cellar with split tokens to track deposits and withdrawals.'],
  P132:['陈铁衣用炉边废料补缀旧甲，让山口守卒熬过了一个严冬。','Chen Tieyi patched worn armor with furnace scraps to see the pass guards through a bitter winter.'],
  P133:['尹灵把矿石磨成不同颜色的细粉，让学徒对照火色辨认杂质。','Yin Ling trains apprentices to identify impurities by testing powdered ores in a flame.'],
  P134:['贲伍带领渔舟趁晨雾绕行浅滩，用渔网拦下了敌军斥候。','Ben Wu took fishing boats around the shoals in morning fog and caught scouts in nets.'],
  P135:['陆藻将渔阳冬日的冰期记在货单上，劝各埠互免封河逾期的罚金。','Lu Zao records freeze dates on manifests and negotiated a waiver for winter shipping delays.']
})

// These six stories begin only after new talent is found and enters service.
arc('P082',
 ['卫俨原在临川渡口替人护粮，曾凭一杆短矛守住三条船。船主给他一块铜牌，许诺同业的船都可搭乘。多年过去，铜牌上的船名只剩一道浅痕，卫俨仍每逢大雾就到渡口候船。','Wei Yan defended three grain boats with a short spear. The owners gave him a bronze token good for passage on any guild boat. Their names have worn away, yet he still waits at the landing on foggy nights.'],
 ['刻名的铜牌','The worn bronze token'],
 ['一个孩子持半块铜牌求援，说家里的运粮船被人扣下。两枚铜牌背面的水纹恰好相接。','A child carrying half a token says the family barge has been seized. The waves on its back match Wei’s token.'],
 ['先垫赎船费','Advance the release fee',{cash:-130,loyalty:5,rep:2}],
 ['请行会作保','Seek the guild’s guarantee',{charm:1,order:1}],
 ['三船之后','The fourth vessel'],
 ['船主送回一舱粮，谢卫俨两次相救。随船的孩子说还有第四艘船等在外港。','The barge returns laden with grain. The child says a fourth vessel is waiting outside the port.'],
 ['行会查清扣船人冒领了第四艘船的护粮钱。那艘船还在外港。','The guild found a false payment claim for a fourth vessel still outside the port.'],
 ['征集渡卒护送','Organize an escort',{wood:-20,grain:220,command:2}],
 ['刻新牌，约定互助','Renew the guild tokens',{rep:2,might:1}])

arc('P089',
 ['奚瑶曾在安陵驿馆整理失散家书，循旧印找回十一位收信人。她把第十二封信藏在衣襟里，每到一处便打听缺了半块石狮的宅门。信里夹着的一根银簪，至今也没有找到主人。','Xi Yao returned eleven lost letters by tracing their seals. The twelfth letter contains a silver pin and a sketch of a broken stone lion. She still asks after that doorway whenever she visits a new town.'],
 ['第十二封家书','The twelfth letter'],
 ['有人认出半边石狮，说门后如今住着三家逃难人。老宅旧主的女儿正好在城外。','Three displaced families live behind the broken lion. The owner’s daughter has returned.'],
 ['付租替三家寻房','Rent lodgings for three families',{cash:-140,approval:3,charm:2}],
 ['邀双方同席议事','Bring both sides together',{order:2}],
 ['归还银簪','A hairpin returned'],
 ['女儿收到了银簪，把空下的老宅托给奚瑶代管。院里还留着旧日藏书。','The daughter accepts the pin and entrusts the house to Xi. A library survives in the courtyard.'],
 ['女儿只取回银簪，答应三家人可继续借住，条件是照料院中的旧书。','The daughter takes only the pin. The families can stay if they care for the old library.'],
 ['出资抄书，传往诸郡','Copy the books for other counties',{goods:-12,science:5,rep:2}],
 ['修家书簿寻访故人','Keep a registry of families',{charm:2,approval:1}])

arc('P094',
 ['阎照用一根红绳指挥无声换骑，追敌时善于绕过坡后盲区。早年失过一匹青骢，他走遍朔原才找到套着旧鞍的空马。自那以后，每次操练散场，他都亲自守在最后一道木栅旁数人头。','Yan Zhao signals remounts with a red cord and rides behind ridges. Years ago he tracked down a missing gray horse only to find the saddle empty. He now waits at the last gate after every drill to count the riders home.'],
 ['无主的鞍','An empty saddle'],
 ['今夜又有空马归营，鞍下系着一根打了死结的红绳。阎照认为是求援的记号。','A riderless horse returns with a knotted red cord. Yan believes it is a distress signal.'],
 ['借马分头搜索','Send out mounted search parties',{horse:-2,command:2,loyalty:4}],
 ['顺蹄印步行追踪','Follow the trail on foot',{might:1}],
 ['谷地回骑','The valley riders'],
 ['搜救队从山谷带回牧人，还有几匹流落多年的军马。','The search party returns with a herder and cavalry mounts lost years ago.'],
 ['蹄印在乱石滩尽头消失，旧同袍却从石缝间钻出，领众人看护在谷底的军马。','The tracks end in scree. A veteran emerges from a cleft and reveals a hidden herd.'],
 ['补给养，重编旧骑','Refit the old troop',{grain:-160,horse:7,command:2}],
 ['散骑入乡，传授马术','Teach local riding',{approval:2,might:2}])

arc('P101',
 ['花照水在江陵的浅盘里试种稻苗，一茬茬挑出最耐雨的种子。她年幼丧母，只存一只底部有裂纹的旧陶盘。当母亲留下的半把谷粒终于抽穗，她把第一穗送到了当年施粥的渡口。','Hua Zhaoshui raises flood-resistant rice in shallow trays. One cracked dish and a handful of seed were all her mother left. When that rice came into ear, she carried the first stalk to the landing where strangers had once fed her.'],
 ['裂盘中的芽','A cracked dish'],
 ['裂盘中的稻芽比其余几盘高了一指。花照水猜是泥水从裂缝里流走的缘故。','Rice in a cracked dish grows taller than the rest. Hua suspects the crack drains excess water.'],
 ['开试验田验证','Fund a trial paddy',{cash:-110,science:4,loyalty:3}],
 ['借院落分盘复种','Repeat the trial in courtyards',{intellect:1}],
 ['头一捧穗','The first sheaf'],
 ['试验田的稻穗压弯了秆，留下的种谷究竟该分给哪一乡？','The first trial crop bends under the weight of grain. Who will receive its seed?'],
 ['每家院落的土质不同，收回来的种谷竟能按高田、低田各分一类。','The household trials yielded separate seed for high ground and low.'],
 ['分发种谷开田讲学','Distribute seeds and hold classes',{goods:-8,grain:180,politics:3}],
 ['留种赈济渡口','Keep relief seed at the landing',{approval:3,rep:1}])

arc('P107',
 ['阮星把临海市集上的百种货样分盒陈列，远商一看便能订货。她原替家中小铺守柜，常因看不到柜台后的海面而偷偷垫高凳子。如今她愿意随商船远行，只为查清每一盒货物究竟产自哪里。','Ruan Xing arranged market samples in a hundred boxes. As a child she stood on a stool to glimpse the sea over the shop counter. Today she sails with traders to learn where every sample comes from.'],
 ['空着的货格','The empty compartment'],
 ['最后一格货样空了。送货的老船主病倒在途中，几家铺子却已收下订金。','One box is empty. Its supplier is ill on the road and shops have already taken deposits.'],
 ['垫付诊资，另雇船只','Pay the healer and hire a boat',{cash:-150,health:3,rep:2}],
 ['挨铺退订，另约交期','Negotiate a new date',{charm:1}],
 ['封盒的印','The seal on the box'],
 ['船主康复，带来一批货和产地印章，愿由阮星代管。','The captain returns with new stock and offers Ruan custody of a maker’s seal.'],
 ['客商等来货物，却有两盒货样的产地印章一模一样。','The new goods arrive bearing the same seal on samples from two different ports.'],
 ['办验货所，登记商印','Register makers’ seals',{wood:-18,goods:16,politics:2}],
 ['派人巡市查验','Inspect the stalls',{order:3,charm:1}])

arc('P112',
 ['常磊能在崎岖山路上整队持盾，曾护送负伤同袍走了四十里。回营替众人解甲时，他发现有几面盾牌已经被山石磨穿。后来他给每面盾内加装两条皮带，卸下便能做担架。','Chang Lei held a shield line for forty li to escort the wounded through the hills. By nightfall several shields had worn through on the rocks. He now fits every shield with two straps so it can serve as a stretcher.'],
 ['磨穿的盾','A shield worn through'],
 ['旧部送来一车损盾，请常磊带着伤兵在营中修补。','Veterans brought a cart of broken shields. They want the recovering troops to help repair them.'],
 ['添置木料设修甲棚','Supply a repair shed',{wood:-24,health:3,command:1}],
 ['拆好盾拼配残件','Salvage usable fittings',{intellect:1}],
 ['四十里山路','Forty li of trail'],
 ['修好的盾牌能抬着伤兵走完山路。老卒想在当年的歇脚处建一座草亭。','The rebuilt shields carry patients over the whole trail. Veterans ask for a shelter at their old rest stop.'],
 ['拆出的皮带恰好能拴住山口草亭的残梁，伤兵认出了当年的歇脚处。','The spare straps can bind the beams of an old shelter. The wounded recognize the place where they once rested.'],
 ['重修歇兵亭','Rebuild the shelter',{stone:-18,health:4,command:2}],
 ['编成山路行军法','Write a mountain drill book',{science:2,might:2}])
