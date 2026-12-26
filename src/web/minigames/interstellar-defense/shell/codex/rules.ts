// How a battle works, in the words of the guide that lies open during a battle, for whoever has none going on: every number from the rules.
import { DEARER, GEAR_DAMAGE, GEAR_HP, LEVEL_OUTPUT, MAX_LEVEL, raceById, RETOOL } from '../../content'
import { WEAK } from '../../crowd'
import { raceGlyph, type GlyphName } from '../../glyphs'
import { SWEEP } from '../../radar'
import { CAPTURE_SECONDS, GARRISON } from '../../sites'
import { BURNING, STORM } from '../../sky'
import { clock } from '../../text'
import { t, type Text } from '../../types'
import { PEOPLES } from './facts'

export interface Rule { glyph: GlyphName; name: Text; text: Text }
const gain = (values: readonly number[]) => Math.round((values[MAX_LEVEL - 1] - 1) * 100), more = (factor: number) => Math.round((factor - 1) * 100)
export const RULES: readonly Rule[] = [
  { glyph: 'swords', name: t('主战场', 'The front'), text: t('兵营出的兵自动推进、自动开打，不理资源点。攻下敌方核心获胜。', 'Camp troops march and fight by themselves and ignore the places. Take the enemy core to win.') },
  { glyph: 'gate', name: t('守星门', 'Holding a gate'), text: t('有些关卡里，你这边的星门要充几分钟的能。核心撑到充满就赢，提前攻下敌方核心也算。', 'In some battles the gate on your side needs a few minutes to charge. If your core lasts that long you win; taking the enemy core earlier counts as well.') },
  { glyph: 'scale', name: t('克制', 'Counters'), text: t('每类兵都有打得过的，也都有怕的。派对了兵，损失一份兵力能换掉对面三四份。', 'Every kind of soldier beats some and fears others. The right troops take three or four times the strength they lose.') },
  { glyph: 'radar', name: t('雷达', 'Radar'), text: t(`雷达每 ${SWEEP} 秒扫一圈，报告敌军有什么兵、哪种最伤你、该换什么来克。扫过之后弱点现形：克制敌人的兵每一击多打 ${more(WEAK)}%，打中会溅出金色火花。研发还能预测敌方兵营、照出隐身的敌人、锁定敌军最多的兵种。`, `A radar sweeps the field every ${SWEEP} s and reports what the enemy has, which of it hurts you most, and what answers it. Once it has looked, weak points show: whoever beats an enemy hits it ${more(WEAK)}% harder, and golden sparks fly. Research adds a forecast of the enemy camps, shows whoever sneaks about, and locks on to the enemy’s most common kind.`) },
  { glyph: 'swap', name: t('换编制', 'Changing squads'), text: t(`多数兵营有两种编制，新造的先派更克制敌军的那种。随时能换，不花晶矿。士兵换装要 ${RETOOL} 秒，这段时间不出兵。`, `Most camps have two squads to choose from, and a new one starts with whoever suits the enemy better. Changing costs no crystals, but the soldiers need ${RETOOL} s to change their gear, and nobody marches out meanwhile.`) },
  { glyph: 'flask', name: t('练兵', 'Drills'), text: t('每种兵都有绝活，在它的兵营里练，最多三级。练成以后，场上的老兵也立刻学会。', 'Every kind of soldier has a trick, drilled in its own camp, up to three ranks. Once drilled, the veterans in the field know it at once.') },
  { glyph: 'march', name: t('撞击', 'Knocking about'), text: t('重的能撞飞轻的：被撞的人会腾空、翻滚、摔倒，爬起来之前打不了人。撞到人堆里会带倒一串，从桥边摔下去就回不来了。盾墙和巨兽推不动。', 'The heavy send the light flying: whoever is hit takes off, tumbles and cannot fight until he is back on his feet. He takes others down with him, and whoever goes over the edge is gone. Walls of shields and giants stay where they are.') },
  { glyph: 'shield', name: t('护盾和盾牌', 'Shields'), text: t('能量护盾罩住全身，不挨打几秒后慢慢回满。手里的盾只挡正面，挡够了会被打破；从背后、头顶来的挡不住。', 'A shield of energy covers the whole body and fills up again after a few quiet seconds. A shield in the hand only stops what comes from the front and breaks when it has had enough; nothing helps against blows from behind or above.') },
  { glyph: 'flag', name: t('争夺资源点', 'Taking a place'), text: t(`清掉守军和炮塔，圈里只剩你的兵，约 ${CAPTURE_SECONDS} 秒占下。守军、驻军和派兵都用「兵力」计算，1 名步枪手算 3。`, `Clear guards and turrets and hold the ring alone for about ${CAPTURE_SECONDS} s. Guards, garrisons and expeditions count in strength; a rifleman is 3.`) },
  { glyph: 'up', name: t('升级', 'Upgrades'), text: t(`兵营每升一级，出兵更快，士兵也换上新装备：4 级兵营的出兵速度是 1 级的 ${LEVEL_OUTPUT[3]} 倍，士兵生命 +${gain(GEAR_HP)}%、伤害 +${gain(GEAR_DAMAGE)}%。`, `Every level lets a camp send troops faster and in better gear: at level 4 it is ${LEVEL_OUTPUT[3]} times as fast as a new one, and its troops have ${gain(GEAR_HP)}% more health and ${gain(GEAR_DAMAGE)}% more damage.`) },
  { glyph: 'crystal', name: t('造还是升', 'Build or upgrade'), text: t(`同一种建筑抢的是同一批零件，每多一座贵 ${more(DEARER)}%。先造几座不同的兵营，再逐座升级，比一直造兵营强得多。`, `Buildings of one kind need the same parts, so each further one costs ${more(DEARER)}% more. Put up a few different camps, then raise them: that beats camp after camp by far.`) },
  { glyph: 'star', name: t('主场', 'Home ground'), text: t('基地外有一圈光边，那是核心的护盾，圈里的士兵受伤更少。它开战时最强，越久越弱，恒星风暴一来就散。炮塔隔着半张地图也打得到前线，敌人越近打得越准。', 'The glowing rim around a base is the shield of its core: troops inside take less harm. It is strongest at the start, wears off by the minute and is gone soon after the star storm sets in. Towers reach the front across half the field and aim better the closer the enemy comes.') },
  { glyph: 'camp', name: t('驻守和专用部队', 'Garrisons and dedicated troops'), text: t(`多余的兵会进驻资源点，敌人来抢时冲出来迎战，上限随等级升到 ${GARRISON.join('、')}。兵营和炮塔也能设成「争夺专用」：兵在基地待命，专等你派去抢点，也自动补驻军。`, `Spare troops move into your places and come out when attacked; the limit grows with the level: ${GARRISON.join(', ')}. Camps and towers can also be set to “Places only”: their troops wait in the base until you send them, and refill garrisons.`) },
  { glyph: 'clock', name: t('恒星风暴', 'Star storm'), text: t(`${clock(STORM)} 起建筑越来越脆，${clock(BURNING)} 起双方核心都被灼烧，战线靠后的一方烧得更快。教学关和守夜时没有风暴。`, `From ${clock(STORM)} buildings grow brittle; from ${clock(BURNING)} both cores burn, faster for whoever was pushed back. There is no storm in the lessons and on a watch at the rift.`) },
  { glyph: 'eye', name: t('换个角度看', 'Another view'), text: t('「视角」可以跟着前线、跟着主力，或自由转动。「飞行观察」让侦察机飞遍整个战场再归位，战斗照常进行。', 'With “View” you stay with the front, follow a soldier or look around freely. “Fly over” sends a drone across the whole field and home again while the battle goes on.') },
]
/** What each people does by itself, without a button. */
export const GIFTS: readonly Rule[] = PEOPLES.map(race => { const { name, gift } = raceById.get(race)!; return { glyph: raceGlyph(race), name: t(`${name.zh}：${gift.name.zh}`, `${name.en}: ${gift.name.en}`), text: t(gift.tip.zh + '。', gift.tip.en + '.') } })
export const KEYS: readonly (readonly [key: Text, what: Text])[] = [
  [t('空格', 'Space'), t('暂停', 'pause')], [t('B', 'B'), t('建造', 'build')], [t('R', 'R'), t('雷达报告', 'radar report')], [t('1–4', '1–4'), t('战术', 'tactics')], [t('F', 'F'), t('速度', 'speed')], [t('G', 'G'), t('全部托管', 'leave it to the aide')], [t('C', 'C'), t('图鉴', 'guide')], [t('V', 'V'), t('切换视角', 'next view')], [t('O', 'O'), t('飞行观察', 'fly over')],
  [t('滚轮', 'Wheel'), t('缩放', 'zoom')], [t('拖动', 'Drag'), t('移动画面', 'move the view')], [t('右键拖动、Q、E', 'Right button, Q, E'), t('转动，先按 V 离开指挥视角', 'turn it, after V has left the command view')], [t('Esc', 'Esc'), t('关闭', 'close')],
]
