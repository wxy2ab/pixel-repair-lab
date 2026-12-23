import { BOSSES } from './bosses'
import { tx, type Text } from './types'

export type BossAspect = 'stone'|'frost'|'tide'|'flame'|'storm'|'grove'|'venom'|'void'|'sun'|'blood'
export type BossArt = 'crush'|'volley'|'nova'|'bind'|'silence'|'charge'|'summon'|'ward'|'drain'|'blink'|'haste'|'storm'
export interface BossZone { x: number; z: number; r: number }
export interface BossEvent {
  t: 'duel'
  cooperation?: boolean
  partners?: number[]
  finisher?: boolean
  stage: 'enter' | 'windup' | 'release' | 'impact' | 'interrupt' | 'transform' | 'death'
  by: number; kind: string; tier: 1|2|3; phase: 1|2; aspect: BossAspect; art: BossArt
  chapter: boolean; x: number; y: number; z: number; zones: BossZone[]; duration: number
}
export interface BossSkill {
  art: BossArt
  name: Text
  detail: Text
  counter: Text
  windup: number
}
export interface BossProfile {
  aspect: BossAspect
  chapter: boolean
  form: Text
  first: BossSkill
  second: BossSkill
  siege?: BossSkill
}
export interface BossCast {
  /** Endless bonus casts record their linked IDs. A solo cast has an empty list. */
  partners?: number[]
  skill: BossSkill
  remaining: number
  duration: number
  zones: BossZone[]
  broken: number
  threshold: number
  land?: number
  pads?: number[]
  roads?: number[]
}
export const ASCEND_SECONDS = 1.25
export interface BossDuel {
  bond?: import('./endlessBosses').BossBond
  /** Actual HP recovered through passive regeneration in an endless boss run. */
  regrown?: number
  /** Simulation age when the last spell fired. Keeps its follow-through distinct from melee. */
  releasedAt?: number
  phase: 1 | 2
  ascendT: number
  profile: BossProfile
  cast?: BossCast
  cooldown: number
  casts: number
  rush?: { from: number; to: number; t: number; zones: BossZone[] }
}
export const breakPercent = (tier: number, chapter: boolean) => chapter ? 11 : tier === 3 ? 12 : tier === 2 ? 15 : 20

const profiles = new Map<string, BossProfile>()
export const bossProfile = (kind: string) => profiles.get(kind)

// The pair is a route through the fight. The second action replaces the first,
// rather than adding another independently ticking cooldown.
type Plan = [BossAspect, BossArt, BossArt, string, string]
const plans: Record<string, Plan> = {
  millcrusher: ['stone','crush','volley','飞旋磨盘','Grinding Wheels'],
  orchardGlutton: ['grove','drain','ward','果核硬壳','Orchard Husk'],
  wolfmother: ['blood','summon','charge','群狼突袭','Pack Pounce'],
  bridgeTroll: ['stone','crush','storm','断桥飞石','Bridgefall'],
  millRat: ['venom','haste','summon','鼠穴爆发','Warren Burst'],
  barkhide: ['grove','ward','bind','老根缠足','Elder Roots'],
  redtail: ['flame','blink','summon','赤尾分身','Redtail Doubles'],
  lanternBrood: ['venom','summon','bind','灯湖蛛网','Lake of Silk'],
  frostback: ['frost','crush','ward','霜背覆甲','Rime Carapace'],
  whiteWolf: ['frost','summon','charge','白牙奔袭','White Fang Rush'],
  galewing: ['storm','volley','silence','风眼禁空','Eye of the Gale'],
  avalancheOgre: ['frost','crush','volley','雪崩三叠','Triple Avalanche'],
  banditChief: ['sun','haste','charge','夺旗驰袭','Flag Raid'],
  oasisStinger: ['venom','blink','drain','尾钩汲血','Barbed Siphon'],
  sandmaw: ['stone','blink','bind','吞沙陷坑','Quicksand Pit'],
  redsandPharaoh: ['sun','ward','summon','沙棺开阵','Open the Tombs'],
  scytheGeneral: ['blood','charge','drain','镰弧收割','Reaping Arc'],
  marketMaster: ['sun','summon','silence','封市禁令','Trade Embargo'],
  fallenBishop: ['void','silence','drain','逆祷','Inverted Prayer'],
  rebelWarlord: ['blood','summon','haste','破阵军令','Break the Line'],
  reedCrab: ['tide','ward','crush','芦滩碎钳','Reed Claw'],
  gatorFiend: ['tide','charge','drain','沼泽死咬','Death Roll'],
  rotMire: ['venom','drain','silence','腐沼瘴气','Bogswell'],
  cragshell: ['tide','ward','nova','退潮震壳','Undertow Shell'],
  cedarTroll: ['grove','crush','drain','松脂汲取','Sap Harvest'],
  frostWyrm: ['frost','volley','silence','凝霜龙息','Rime Breath'],
  auroraWitch: ['frost','blink','bind','极光冰笼','Aurora Cage'],
  glacierColossus: ['frost','ward','silence','万里冰封','Whiteout'],
  sunsetPriest: ['sun','ward','drain','日蚀祭礼','Sun Offering'],
  scorpionKing: ['venom','blink','summon','沙蝎破巢','Scorpion Nest'],
  stackshell: ['stone','ward','crush','叠岩重锤','Cairn Hammer'],
  obeliskWarden: ['sun','silence','storm','碑林日冕','Solar Obelisks'],
  tuskCorsair: ['tide','crush','volley','舷炮连发','Broadside'],
  bonecoat: ['void','summon','volley','白骨齐射','Bone Salvo'],
  drownedAdmiral: ['tide','blink','silence','沉舰禁航','Ghost Blockade'],
  cannonQueen: ['storm','volley','storm','三角交叉炮','Crossfire'],
  glowcave: ['venom','bind','blink','暗穴潜袭','Grotto Ambush'],
  amethystGolem: ['stone','crush','blink','紫晶地裂','Amethyst Rift'],
  goblinKing: ['blood','haste','summon','金库伏兵','Vault Ambush'],
  abyssMinotaur: ['blood','nova','charge','碎阵冲角','Labyrinth Charge'],
  cinderBrute: ['flame','charge','silence','焦土禁锢','Scorched Earth'],
  bridgeFiend: ['flame','ward','volley','熔桥火雨','Molten Rain'],
  obsidianColossus: ['stone','ward','nova','黑曜爆裂','Obsidian Burst'],
  magmaTyrant: ['flame','summon','nova','地心喷涌','Caldera'],
  sulfurSpirit: ['flame','blink','silence','硫磺烟幕','Sulphur Veil'],
  ashKnight: ['flame','charge','ward','余烬铁骑','Cinder Guard'],
  goldDrake: ['sun','haste','volley','熔金吐息','Molten Gold'],
  blazePhoenix: ['flame','volley','summon','浴火分羽','Ash Rebirth'],
  fireflyQueen: ['grove','blink','summon','萤光繁星','Lucent Swarm'],
  sporeLord: ['venom','drain','bind','寄生孢团','Parasitic Bloom'],
  hedgeWitch: ['grove','summon','silence','篱下咒缚','Hedge Curse'],
  thornshard: ['grove','ward','crush','晶刺穿地','Crystal Thorns'],
  echoMage: ['storm','blink','summon','回声军团','Echo Host'],
  mirrorWraith: ['void','blink','ward','碎镜结界','Mirror Shroud'],
  prismColossus: ['storm','crush','silence','棱镜折光','Prism Flare'],
  rogueArchmage: ['storm','summon','blink','换位雷阵','Thunder Shift'],
  mapleMaiden: ['grove','blink','drain','红枫夺灵','Maple Siphon'],
  moonshadow: ['void','blink','silence','月蚀无声','Lunar Hush'],
  foxfireLord: ['flame','haste','summon','百灯夜行','Lantern Parade'],
  ninetail: ['void','summon','blink','九尾迷踪','Ninefold Mirage'],
  surfbreaker: ['tide','crush','charge','劈浪横冲','Breakwater Rush'],
  stormDrake: ['storm','haste','volley','雷云瀑雨','Cloudburst'],
  drownedGiant: ['tide','drain','crush','沉锚砸击','Anchor Drop'],
  abyssSpawn: ['tide','summon','drain','深海绞索','Abyssal Grasp'],
  rootdigger: ['grove','blink','crush','翻土掘根','Uproot'],
  canopyWyrm: ['grove','haste','silence','林冠毒风','Canopy Gale'],
  nineHydra: ['venom','summon','volley','九首吐息','Hydra Breath'],
  rotheart: ['grove','crush','summon','腐心寄生','Heartwood Seeds'],
  boneDragon: ['void','summon','drain','龙骨摄魂','Marrow Siphon'],
  dragonKing: ['sun','ward','volley','王翼焚风','Royal Downburst'],
  blackMatriarch: ['frost','summon','storm','黑翼寒潮','Blackwing Squall'],
  dragonfireWarlord: ['flame','charge','storm','龙焰封路','Dragonfire Rampart'],
  gatebreaker: ['stone','charge','volley','破门投石','Breach Mortars'],
  voidLibrarian: ['void','blink','bind','禁书封页','Forbidden Pages'],
  gargoyleLord: ['stone','summon','ward','石翼壁垒','Stonewing Bastion'],
  evernightQueen: ['void','drain','silence','永夜帷幕','Long Night'],
  ravenLord: ['void','blink','volley','鸦羽掠阵','Raven Barrage'],
  hellsmith: ['flame','crush','ward','魔炉淬甲','Infernal Temper'],
  broodQueen: ['venom','ward','summon','万卵孵化','Brood Hatch'],
  demonKing: ['void','nova','storm','终焉四印','Four Seals of Ruin'],
}

// Elite waves borrow bosses from other chapters. Keep their behaviour keyed to
// the actual creature, independent of the map, wave, or encounter order.
const captains: Record<string, Plan> = {
  hogBoss:['blood','charge','crush','野猪翻栏','Boar Slam'], grainThief:['sun','haste','blink','破仓遁走','Granary Escape'],
  brambleSpider:['grove','bind','summon','棘卵孵化','Briar Hatch'], nightBat:['void','summon','haste','夜翼急掠','Midnight Rush'],
  cragHurler:['stone','volley','crush','滚岩坠击','Boulder Drop'], snowGargoyle:['frost','summon','ward','雪翼护身','Snowwing Shell'],
  duneBeetle:['sun','ward','charge','金甲冲沙','Dune Stampede'], mirageWitch:['sun','blink','drain','蜃影摄魂','Mirage Feast'],
  redsandColossus:['stone','crush','ward','石砂护城','Sand Rampart'], tombWyrm:['void','silence','summon','墓穴唤卫','Crypt Call'],
  rebelSergeant:['blood','volley','haste','连弩进军','Crossbow March'], shieldCaptain:['blood','ward','crush','盾墙重击','Shieldwall Bash'],
  siegeBreaker:['stone','charge','storm','攻城裂炮','Breach Barrage'], mercWyrm:['sun','volley','summon','雇佣飞骑','Sky Mercenaries'],
  bogWitch:['venom','bind','drain','泥潭吮血','Mire Siphon'], leechLord:['venom','drain','nova','血池迸裂','Bloodpool Burst'],
  bogHydra:['venom','ward','volley','双首毒雨','Twin Venom'], fogwing:['tide','silence','bind','迷雾囚笼','Fog Prison'],
  icefang:['frost','charge','bind','霜牙锁足','Icefang Trap'], frostShaman:['frost','ward','drain','寒气夺魂','Cold Harvest'],
  tundraYeti:['frost','nova','crush','冻土震裂','Permafrost Slam'], blizzardRoc:['frost','storm','volley','冰羽攒射','Icepinion Salvo'],
  reefShaman:['tide','ward','drain','珊瑚祭礼','Coral Offering'], gullKing:['tide','summon','volley','鸥群俯冲','Flock Dive'],
  templeBull:['sun','charge','nova','圣殿怒震','Temple Tremor'], sunfireWyrm:['sun','volley','storm','烈日焚城','Sunfire Siege'],
  firstMate:['tide','haste','crush','船锚重砸','Keel Strike'], stormParrot:['storm','silence','volley','雷羽齐射','Thunder Feathers'],
  coralTortoise:['tide','crush','ward','珊瑚护礁','Reef Shell'], stormWyrm:['storm','storm','summon','风暴飞群','Tempest Flock'],
  tunnelKing:['stone','blink','crush','破土锯击','Tunneler Slam'], gemGremlin:['storm','blink','haste','晶屑疾行','Shard Sprint'],
  crystalWyrm:['frost','silence','storm','冰棱阵雨','Shardstorm'], deeprock:['stone','ward','storm','崩岩裂谷','Deep Rift'],
  forgeImp:['flame','blink','haste','炉火催行','Stoke the Forge'], slagTroll:['flame','drain','crush','熔渣重击','Slag Slam'],
  lavaWyrm:['flame','storm','volley','岩浆飞弹','Lava Bombs'], anvilHurler:['stone','volley','ward','铁砧防线','Anvil Wall'],
  cinderBat:['flame','summon','haste','燎原急行','Wildfire Rush'], ashShaman:['flame','drain','ward','灰烟庇护','Ash Mantle'],
  magmaGiant:['flame','nova','ward','岩浆铸甲','Molten Plate'], pyreWyrm:['flame','volley','storm','天火尽燃','Pyre Storm'],
  pranksprite:['grove','blink','bind','绊脚藤','Tangle Trick'], mossWitch:['grove','drain','summon','苔群破土','Mossling Call'],
  grovewarden:['grove','crush','ward','林地铁壁','Woodland Wall'], faeWyrm:['grove','volley','silence','静默花粉','Hush Pollen'],
  grimoireImp:['void','blink','haste','疾行咒页','Fleetfoot Page'], runawayApprentice:['storm','summon','bind','失控锁链','Wild Shackles'],
  archLich:['void','drain','summon','亡者点兵','Muster the Dead'], runeGolem:['storm','silence','crush','符文巨拳','Runic Fist'],
  lanternGhost:['void','blink','drain','鬼灯窃魂','Lantern Theft'], crowTengu:['storm','silence','haste','鸦翼乘风','Tengu Gale'],
  redOni:['blood','drain','nova','赤鬼震怒','Oni Fury'], shadewing:['void','volley','storm','暗羽风暴','Nightfeather Storm'],
  tidecaller:['tide','drain','haste','顺潮奔涌','Flowing March'], corsairVanguard:['tide','charge','volley','抢滩掩射','Landing Salvo'],
  krakenWhelp:['tide','bind','drain','幼腕虹吸','Tentacle Tap'], thunderRoc:['storm','storm','silence','落雷断火','Thunder Lock'],
  thornRider:['grove','charge','bind','荆棘马绊','Thorn Snare'], barkShaman:['grove','ward','haste','春芽催阵','Spring March'],
  rootbound:['grove','bind','ward','盘根护阵','Rootwall'], canopyBrood:['venom','silence','summon','林冠孵群','Canopy Hatch'],
  drakeling:['flame','haste','volley','幼龙喷火','Drake Spit'], dragonPriest:['sun','drain','ward','龙鳞祷告','Scale Prayer'],
  wyrmLord:['flame','summon','storm','齐翼轰炸','Wing Barrage'], dragonblood:['blood','drain','ward','龙血淬体','Dragonblood Aegis'],
  shadeImp:['void','blink','summon','暗影同党','Shadow Gang'], doomDrummer:['blood','ward','haste','末日急鼓','Doombeat'],
  voidOgre:['void','volley','crush','虚空重压','Void Crush'], nightwing:['frost','volley','summon','冻翼雏群','Frostwing Flock'],
  hellhound:['blood','charge','bind','炼狱锁链','Hell Chains'], lairWarlock:['void','silence','ward','魔巢结界','Lair Ward'],
  pitLord:['blood','nova','drain','深渊血祭','Pit Offering'], doomWyrm:['void','storm','summon','终末唤群','Last Brood'],
}

const aspects: Record<BossAspect, [Text,Text]> = {
  stone: [tx('裂岩','Stone'), tx('磐石重铠','Stone Mantle')],
  frost: [tx('霜寒','Frost'), tx('霜棘王冠','Rime Crown')],
  tide: [tx('狂澜','Tidal'), tx('潮汐战戟','Trident of the Deep')],
  flame: [tx('烈火','Ember'), tx('焚天羽翼','Inferno Wings')],
  storm: [tx('雷霆','Thunder'), tx('风暴雷矛','Storm Lance')],
  grove: [tx('森灵','Wildwood'), tx('古木虬枝','Elder Boughs')],
  venom: [tx('蚀骨','Venom'), tx('剧毒双螯','Venom Pincers')],
  void: [tx('虚空','Void'), tx('虚空魔眼','Eye of the Void')],
  sun: [tx('灼日','Solar'), tx('日冕圣剑','Crown of Dawn')],
  blood: [tx('血色','Blood'), tx('赤翼血镰','Bloodwing Scythe')],
}

type Description = [Text, Text, Text]
const arts: Record<BossArt, Description> = {
  crush: [tx('震地','Quake'),tx('砸击脚下，重伤并震晕圈内守军。','Slams the ground, damaging and stunning defenders inside the circle.'),tx('撤出首领脚下的地圈','Back away from the slam')],
  volley: [tx('齐射','Volley'),tx('锁定英雄与守军的位置落弹。弹圈锁定后不会追踪。','Bombards marked defenders. The blast circles stop tracking at the start of the cast.'),tx('看到落点就移开英雄','Leave the marked spots')],
  nova: [tx('冲击','Nova'),tx('在身边及前路引爆冲击波，震伤守军。','Detonates shockwaves at its feet and up the road.'),tx('从侧面撤出冲击圈','Sidestep both circles')],
  bind: [tx('缚阵','Snare'),tx('锁定英雄或前方守军，短暂困住命中者。','Traps defenders at the marked position for a short time.'),tx('英雄移出束缚圈','Move out of the snare')],
  silence: [tx('封锁','Lockdown'),tx('标记附近火力最强的塔区，短暂沉默圈内防御塔。','Marks the busiest nearby tower and briefly disables towers in the circle.'),tx('集火打断，分散建塔','Break the cast or spread towers')],
  charge: [tx('冲锋','Rush'),tx('冲破拦截，沿道路突进，在落点震伤守军。','Breaks free and rushes down the road, striking defenders at the landing point.'),tx('避开落点，后方拦截','Evade and block farther back')],
  summon: [tx('召集','Rally'),tx('在标记的路段召来援军。','Calls reinforcements onto the marked stretch of road.'),tx('留范围技能清援军','Save area damage for the adds')],
  ward: [tx('壁垒','Bulwark'),tx('为圈内友军减免物理和魔法伤害，持续 4 秒。','Reduces physical and magic damage on allies inside the ring for 4s.'),tx('用真伤穿盾或等盾消失','Use true damage or wait it out')],
  drain: [tx('汲取','Siphon'),tx('吸取圈内守军的生命，落空时无法回血。','Steals life from defenders in the circle. A miss grants no healing.'),tx('把英雄和士兵撤出圈','Pull your troops out')],
  blink: [tx('闪袭','Ambush'),tx('跃过拦截者，在前方标记处现身并震伤守军。','Leaps past blockers, striking at the marked destination.'),tx('在落点后方布防','Block beyond the landing')],
  haste: [tx('号令','Command'),tx('催动圈内友军加速冲锋，持续 4 秒。','Speeds up allies inside the circle for 4s.'),tx('留减速技能压住冲锋','Slow the charge')],
  storm: [tx('天罚','Tempest'),tx('在数个落点同时轰击守军并短暂压制防御塔。','Shells multiple locations and briefly suppresses towers in the blast.'),tx('走出落点，集火打断','Evade and focus fire')],
}

// Each chapter finale has its own targeting rule or consequence in the second phase.
const finales: Record<string, [Text,Text,Text]> = {
  bridgeTroll:[tx('断桥巨神','Bridgebreaker'),tx('身前连续三个路段同时落石，震伤守军并压制塔火。','Rocks smash three road sections ahead, damaging troops and suppressing towers.'),tx('向路侧躲开落石','Dodge sideways')],
  lanternBrood:[tx('织夜蛛后','Night Weaver'),tx('以三张蛛网围猎守军。困住任何人便孵化两只幼蛛。','Casts three nets. Catching a defender hatches two spiderlings.'),tx('撤走英雄，避免孵化','Leave the nets to prevent hatching')],
  avalancheOgre:[tx('三首雪崩炮','Triple Howitzer'),tx('三处雪崩瞄准守军，命中者被冰封。','Three avalanches freeze defenders caught in their tracks.'),tx('分开集结，躲雪崩','Spread out and dodge')],
  redsandPharaoh:[tx('吞日冥蛇','Sun Eater'),tx('在身前身后开启两座墓门，各召两名受护的亡骨兵。','Opens tombs ahead and behind, each calling two shielded skeletons.'),tx('在前方墓门留范围技','Cover the forward tomb')],
  rebelWarlord:[tx('赤旗暴君','Red Standard'),tx('周围部队同时获得加速和减伤，持续 4 秒。','Grants nearby troops a 4s burst of speed and damage reduction.'),tx('先束缚，等护甲消退','Slow the host until armor fades')],
  cragshell:[tx('潮汐寄居王','King of the Undertow'),tx('冲击自身和前路，命中守军就为自己加盾 4 秒。','Blasts two circles. Hitting a defender grants a 4s shield.'),tx('躲开双圈阻止加盾','Evade both to deny the shield')],
  glacierColossus:[tx('裂冰双轮','Riftwheel'),tx('冻结两座高输出塔，点击冰封的塔可提前解冻。','Freezes two high-output towers. Tap frozen towers to free them early.'),tx('打断或点击破冰','Interrupt or tap to thaw')],
  obeliskWarden:[tx('四方日轮','Zenith Machine'),tx('以火力最强的塔为中心排出十字光阵，打击守军并短暂停塔。','A cross of blasts suppresses towers around the most powerful defense.'),tx('远离高火力塔群','Leave the strongest tower')],
  cannonQueen:[tx('海上要塞','Dreadnought'),tx('同时炮击英雄和两座主力塔，压制圈内塔火。','Bombards the hero and two key towers, silencing guns inside the blasts.'),tx('移开英雄，全力打断','Evade and break the salvo')],
  abyssMinotaur:[tx('嗜血狂牛','Crimson Bull'),tx('沿路冲刺穿过拦截，沿途三处冲击均能击晕守军。','Charges through the line, stunning at three points along its path.'),tx('横向撤离，后方设防','Dodge to the side')],
  magmaTyrant:[tx('地裂钻井','Caldera Engine'),tx('在自身和前后两侧同时喷发，命中守军会加速 4 秒。','Erupts behind, ahead and underfoot. A hit grants 4s of haste.'),tx('离开火圈阻止加速','Evade to deny haste')],
  blazePhoenix:[tx('双首日轮','Twin Suns'),tx('放飞两群加速的火蝠。复活时保留第二形态。','Releases two flights of hasted bats. Keeps this form after rebirth.'),tx('留对空技能扫清火蝠','Hold anti-air for the bats')],
  thornshard:[tx('棘噬王花','Devouring Bloom'),tx('在脚下和英雄位置长出尖刺，定住命中者并获得短暂护盾。','Roots defenders under the giant and the hero. A hit grants a shield.'),tx('拉开距离再换位','Back off and sidestep')],
  rogueArchmage:[tx('万象剑仪','Orrery of Blades'),tx('跃向前路，起点和终点同时放电，震伤守军并压制塔火。','Blinks ahead and shocks both ends, hurting troops and disabling towers.'),tx('避开传送两端','Avoid both ends of the rift')],
  ninetail:[tx('双扇狐巫','Shrine Dancer'),tx('跃向前方最远的印记，在另外两处留下狼影。','Blinks to the farthest seal, leaving wolves at the other two.'),tx('最远处拦截真身','Block the farthest seal')],
  abyssSpawn:[tx('裂海三喉','Thrice Hungering'),tx('三条触腕锁定守军，每命中一人便回血，最多恢复 6%。','Three tentacles siphon life per defender caught, up to 6% health.'),tx('分散撤出吸血圈','Disperse and retreat')],
  rotheart:[tx('寄生角兽','Thorn Stag'),tx('在前路长出两只泥怪，身后的两只泥怪掩护同伴并获得加速。','Spawns two mudlings ahead and two hasted mudlings behind.'),tx('守住前路，减速后队','Guard the front and slow the rear')],
  dragonfireWarlord:[tx('龙焰战神','Drake Ascendant'),tx('沿路布下四道龙焰，震伤守军并熄灭圈内塔火。','Four dragonfire blasts travel down the road, hitting troops and silencing guns.'),tx('远离道路中心线','Move off the road')],
  evernightQueen:[tx('蚀月鳐','Eclipse Ray'),tx('同时封锁三座主力塔，禁锢塔旁守军。','Shuts down three high-output towers and binds nearby defenders.'),tx('分散塔群，撤出黑域','Disperse and exit the dark')],
  demonKing:[tx('三首末日兽','The Threefold End'),tx('同时引爆英雄、两座主力塔和王座脚下的四印。命中守军就会回血。','Detonates four seals at the hero, two strong towers and the throne. Hits restore health.'),tx('远离四印，再集火破法','Evade all four and break the cast')],
}

function makeSkill(aspect: BossAspect, art: BossArt, tier: number, name?: Text, finale?: [Text,Text,Text]): BossSkill {
  const [label, detail, counter] = arts[art], prefix = aspects[aspect][0]
  return {
    art, name: name ?? tx(prefix.zh + label.zh, prefix.en + ' ' + label.en),
    detail: finale?.[1] ?? detail, counter: finale?.[2] ?? counter,
    windup: finale ? 3.2 : tier === 3 ? 2.6 : tier === 2 ? 2.3 : 2.1,
  }
}
const siegeSkills: Record<string, BossSkill> = {
  ice: { art:'silence', windup:2.6, name:tx('冰封塔楼','Deep Freeze'), detail:tx('冻结标记的塔。连续点击可迅速破冰。','Freezes marked towers. Tap them repeatedly to break the ice.'), counter:tx('打断或点击破冰','Interrupt or tap to thaw') },
  rubble: { art:'silence', windup:2.6, name:tx('山岩压顶','Rockfall'), detail:tx('掩埋标记的塔位。连续点击清除碎石。','Buries marked pads. Tap repeatedly to clear the rubble.'), counter:tx('打断或点击清石','Interrupt or tap away rocks') },
  seal: { art:'silence', windup:2.8, name:tx('禁塔咒印','Tower Hex'), detail:tx('封印标记的塔位。可用金币解除。','Seals marked pads. Spend gold to remove the seals.'), counter:tx('打断或预留解封金币','Interrupt or save gold') },
}
for (const [kind, def] of Object.entries(BOSSES)) {
  const [aspect, a, b, zh, en] = plans[kind] ?? captains[kind]
  const chapter = finales[kind]
  profiles.set(kind, {
    aspect, chapter: !!chapter, form: chapter?.[0] ?? aspects[aspect][1],
    first: makeSkill(aspect, a, def.boss!),
    siege: def.jam ? siegeSkills[def.jam.mode] : undefined,
    second: makeSkill(aspect, b, def.boss!, tx(zh,en), chapter),
  })
}
