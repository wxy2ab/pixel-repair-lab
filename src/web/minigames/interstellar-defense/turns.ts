// What the turning points of the tasks are called in the report. A task tells the books a word and a number (`Mission.tell`), and here stands
// what that means and how much it matters. A word that is missing here is told with what the people of the task have said to it.
import { t, type Text } from './types'

/** How much it matters, from 0 to 100, and the words for it. `n` is the number the task has given along with the word. */
export type Turn = readonly [weight: number, words: (n: number) => Text]
const wave: Turn = [24, n => t(`第 ${n} 批敌军过来了`, `Wave ${n} came through`)]
/** The last night: whose seal it is, and `n` how many of the five are set by now. */
const seal = (zh: string, en: string): Turn => [80, n => t(`${zh}的印盖上了，第 ${n} 枚`, `${en} seal was set, number ${n}`)]
const TONES = [t('圆', 'circle'), t('三角', 'triangle'), t('方', 'square')]

export const TURNS: Readonly<Record<number, Readonly<Record<string, Turn>>>> = {
  56: {
    wave, depart: [46, n => t(`第 ${n} 辆接班车发车`, `Shuttle ${n} departed`)], hurt: [52, () => t('一辆接班车只剩不到六成', 'A shuttle was down to less than 60%')],
    lost: [88, n => t(`接班车毁了 ${n} 辆`, `Shuttles lost: ${n}`)], home: [76, n => t(`到站的接班车：${n} 辆`, `Shuttles at the station: ${n}`)],
  },
  57: {
    gang: [30, n => t(`第 ${n} 伙剪线的出发了`, `Gang ${n} set out to cut the line`)], taken: [56, n => t(`占下 ${n} 号中继旁边的据点`, `Took the place beside relay ${n}`)],
    cut: [72, n => t(`${n} 号中继旁边的据点丢了，扫描要从头来`, `Lost the place beside relay ${n}, so the sweep started over`)], dark: [68, () => t('通过的 1 号中继又丢了', 'Relay 1 had answered and was lost again')],
    answer: [80, n => t(`${n} 号中继有了回音`, `Relay ${n} answered`)],
  },
  58: {
    party: [30, n => t(`第 ${n} 队突击小队出发`, `Raiding party ${n} set out`)], turn: [52, () => t('一队人半路改了目标', 'A party changed its mind on the way')],
    beaten: [54, n => t(`打退 ${n} 队突击小队`, `Raiding parties beaten: ${n}`)], lost: [88, n => t(`卵没了 ${n} 窝`, `Clutches lost: ${n}`)],
  },
  59: {
    right: [78, n => t(`第 ${n} 拍唱对了`, `Beat ${n} was right`)], wrong: [66, () => t('唱早了一拍，那座回声台安静了 12 秒', 'One beat too early: that tower fell silent for 12 s')],
    taken: [48, n => t(`${TONES[n - 1]?.zh}形回声台旁边的据点丢了`, `Lost the place beside the tower with the ${TONES[n - 1]?.en}`)],
  },
  60: {
    wave, sail: [50, () => t('医疗船离港', 'The hospital ship left the pier')], moor: [68, n => t(`${n} 号航标不亮，医疗船停下来等`, `Buoy ${n} was dark, and the ship moored to wait`)],
    go: [58, n => t(`${n} 号航标亮了，医疗船接着走`, `Buoy ${n} was lit, and the ship moved on`)], lit: [52, n => t(`点亮 ${n} 号航标`, `Buoy ${n} was lit`)], dark: [70, n => t(`${n} 号航标灭了`, `Buoy ${n} went dark`)],
    passed: [74, n => t(`医疗船过了第 ${n} 段断桥`, `The ship was past broken span ${n}`)], hurt: [62, () => t('医疗船的船体不到 75%', 'The hull of the ship fell below 75%')],
    tight: [56, () => t('再等下去，天亮前就来不及到岸了', 'Any longer wait would have cost the ship its landfall before dawn')], home: [84, () => t('医疗船到岸', 'The hospital ship reached the far shore')],
  },
  61: {
    well: [58, () => t('星能井到手', 'The star well was ours')], cut: [72, () => t('星能井丢了', 'The star well was lost')], load: [54, n => t(`攒满第 ${n} 份光`, `Load ${n} of light was filled`)],
    light: [80, n => t(`亮起来的避难站：${n} 座`, `Shelters lit: ${n}`)],
  },
  62: {
    claim: wave, yard: [58, () => t('占下回收场，开始修理', 'Took the salvage yard, and the repairs began')], cut: [72, () => t('回收场丢了，修理停下', 'Lost the salvage yard, and the repairs stopped')],
    fixed: [80, n => t(`修好的停机装置：${n} 台`, `Machines repaired: ${n}`)], rumble: [52, () => t('最后一批人朝回收场滚过来', 'The last ones came rolling towards the yard')],
    loading: [68, () => t('叫来了拖车', 'The carrier was called')], hit: [68, () => t('装车的时候挨了打', 'A machine was hit while it was being loaded')],
  },
  63: {
    wave, half: [74, () => t('旧灯塔剩下不到一半', 'Less than half of the old lighthouse was left')], study: [72, n => t(`做完的雷达研究：${n} 项`, `Radar studies finished: ${n}`)],
  },
  64: {
    gang: wave, bite: [40, () => t('采石机凿下第一口', 'The quarry machines took their first bite')], crack: [74, n => t(`老山的肩膀剩下不到 ${100 - n * 25}%`, `Less than ${100 - n * 25}% of the shoulder was left`)],
    machine: [80, n => t(`砸停的采石机：${n} 台`, `Quarry machines stopped: ${n}`)],
  },
  65: {
    glow: [36, n => t(`天上亮起第 ${n} 颗小星`, `Small star ${n} began to glow`)], landed: [48, n => t(`${n} 号石童落地`, `Child ${n} landed`)], found: [64, n => t(`接到 ${n} 号石童`, `Child ${n} was found`)],
    hurt: [88, () => t('一名石童受了伤，回不了家', 'A child was hurt and could not go home')], taken: [86, () => t('等得太久，一名石童被巡逻队收走了', 'Nobody came in time, and a patrol took a child away')], home: [78, n => t(`到家的石童：${n} 名`, `Children home: ${n}`)], all: [40, () => t('石童都到家了', 'All of the children were home')],
  },
  66: {
    wave, marked: [62, n => t(`${n} 号标记舰出现`, `Marked sunship ${n} appeared`)], scan: [50, () => t('雷达扫完了第一圈', 'The radar finished its first sweep')], down: [82, n => t(`落下来的标记舰：${n} 艘`, `Marked sunships brought down: ${n}`)],
    hit: [72, () => t('打下它的是突击营换出来的导弹手', 'It fell to rocketeers of the camp that had been changed over')],
  },
  67: {
    wave, clouds: [46, n => t(`第 ${n} 场酸雨的云聚起来了`, `The clouds of shower ${n} gathered`)], rain: [50, n => t(`第 ${n} 场酸雨落下来`, `Shower ${n} came down`)], dry: [74, n => t(`应急穹顶挡住了第 ${n} 场雨`, `An emergency dome kept shower ${n} off`)],
    soaked: [68, n => t(`第 ${n} 场雨没有应急穹顶挡着`, `No emergency dome stood in the way of shower ${n}`)], lost: [88, n => t(`丢掉的阵地：${n} 组`, `Positions lost: ${n}`)],
  },
  68: { wave, hush: [82, n => t(`哑掉的重炮：${n} 门`, `Guns silenced: ${n}`)], pit: [84, n => t(`毁掉的开局育虫坑：${n} 座`, `Brood pits from the start lost: ${n}`)] },
  69: {
    wave, stinger: [64, n => t(`刺虫练到 ${n} 级`, `Stingers drilled to rank ${n}`)], rhino: [64, n => t(`犀角虫练到 ${n} 级`, `Rhinos drilled to rank ${n}`)],
    cloud: [76, () => t('刺虫亮出了毒雾', 'The stingers showed their cloud of venom')], charge: [76, () => t('犀角虫亮出了大冲撞', 'The rhinos showed their great charge')],
  },
  70: {
    nails: wave, flicker: [38, () => t('桥边闪了起来', 'The brink began to flicker')], blades: [56, n => t(`第 ${n} 批影刃落在灯塔旁边`, `Shades landed beside the lighthouse, party ${n}`)],
    mirror: [66, n => n > 1 ? t(`弹回去的钢钉满 ${n} 发`, `${n} nails sent back`) : t('第一发钢钉被弹了回去', 'The first nail was sent back')], touched: [70, () => t('灯塔挨了近身的一击', 'A blow at close quarters reached the lighthouse')],
    half: [74, () => t('旧灯塔剩下不到一半', 'Less than half of the old lighthouse was left')],
  },
  71: {
    crews: wave, rack: [44, n => t(`${n} 号防空架立了起来`, `Missile rack ${n} went up`)], launch: [60, n => t(`${n} 号日轮舰起航`, `Sunship ${n} cast off`)], silent: [80, n => t(`拆掉的防空架：${n} 座`, `Missile racks destroyed: ${n}`)],
    lost: [88, n => t(`毁掉的带标记日轮舰：${n} 艘`, `Marked sunships lost: ${n}`)], home: [84, n => t(`归港的日轮舰：${n} 艘`, `Sunships home: ${n}`)],
  },
  72: {
    wave, loan: [58, () => t('第一次骇入成功', 'The first enemy was taken over')], kind: [80, n => t(`借到的敌军：${n} 种`, `Kinds of enemies borrowed: ${n}`)], helped: [68, () => t('借来的帮着放倒了一个', 'Somebody borrowed helped to bring one down')],
  },
  73: {
    heavy: [50, n => t(`第 ${n} 个重装出发`, `Heavy ${n} set out`)], held: [68, () => t('静滞场定住了一个重装', 'A stasis field held one of the heavies')], beaten: [82, n => t(`放倒的重装：${n} 个`, `Heavies brought down: ${n}`)],
    over: [88, n => t(`越过警戒线的重装：${n} 个`, `Heavies across the warning line: ${n}`)],
  },
  74: { edge: [58, n => t(`推下桥边的敌军：${n} 名`, `Enemies pushed over the edge: ${n}`)], dozen: [72, () => t('推下了第十二名', 'The twelfth went over the edge')] },
  75: {
    column: wave, left: [36, () => t('一队空降舱落向左翼', 'A squad of drop pods came down on the left wing')], right: [36, () => t('一队空降舱落向右翼', 'A squad of drop pods came down on the right wing')],
    step: [72, n => t(`走进睡眠圈的敌军：${n} 名`, `Enemies inside the sleeping circle: ${n}`)],
  },
  76: {
    column: wave, ship: [48, n => t(`接班船 ${n} 号来了，等着灯`, `Relief ship ${n} turned up and waited for a light`)], course: [66, () => t('灯开对了，船往码头开', 'It was the right light, and the ship made for the pier')],
    wrong: [72, () => t('灯点错了，船往外漂', 'It was the wrong lamp, and the ship drifted off')], docked: [82, n => t(`靠岸的接班船：${n} 艘`, `Relief ships at the pier: ${n}`)],
    knock: [54, n => t(`雷达听见 ${n} 号船里有人在敲`, `The radar heard somebody knocking inside ship ${n}`)], paper: [54, n => t(`雷达看清 ${n} 号船的帆是一叠旧借条`, `The radar saw that the sail of ship ${n} was a stack of old IOUs`)],
    snore: [54, n => t(`雷达听见 ${n} 号船里在打呼噜`, `The radar heard snoring inside ship ${n}`)],
  },
  77: {
    column: wave, verse: [40, n => t(`第 ${n} 段快来了`, `Phrase ${n} was about to begin`)], sung: [80, n => t(`接上了第 ${n} 段`, `Phrase ${n} was answered`)], again: [54, () => t('这一小节没接全，再来一遍', 'The bar was not complete and came round again')],
  },
  78: {
    column: wave, moths: [34, n => t(`地在抖，第 ${n} 拨要钻出来了`, `The ground trembled: party ${n} was about to come up`)], snuffed: [74, n => t(`灯芯被踩灭，这是第 ${n} 次`, `A wick was trampled out, number ${n}`)],
    beam: [36, n => t(`光束接上${['近处', '半路', '远处'][n - 1] ?? ''}的灯芯`, `A beam went to the ${['near', 'middle', 'far'][n - 1] ?? 'next'} wick`)], full: [80, n => t(`充满的灯芯：${n} 处`, `Wicks filled: ${n}`)],
  },
  79: {
    column: wave, 'visit-one': [36, () => t('一支拆除组冲着一号检修台去了', 'A wrecking crew made for workbench 1')], 'visit-two': [36, () => t('一支拆除组冲着二号检修台去了', 'A wrecking crew made for workbench 2')],
    first: [44, n => n > 0 ? t(`先修 ${n} 号台`, `Workbench ${n} came first`) : t('两台一起修', 'Both workbenches at once')], held: [52, n => t(`${n} 号台被围住，活停了`, `Workbench ${n} was overrun, and the work stopped`)],
    flicker: [66, n => t(`${n} 号台试灯断了，从头再试`, `The lamp test at workbench ${n} broke off and started over`)], wire: [50, n => t(`${n} 号台校准完，开始接线`, `Workbench ${n} was calibrated, and the wiring began`)],
    test: [58, n => t(`${n} 号台接完线，开始试灯`, `Workbench ${n} was wired, and the lamp test began`)], bench: [82, n => t(`装好的检修台：${n} 台`, `Workbenches finished: ${n}`)],
  },
  80: {
    column: wave, caller: [36, n => t(`第 ${n} 队投影在跟前冒了出来`, `Squad ${n} of projections turned up close by`)], unfinished: [70, n => t(`第 ${n} 班到点还没做完，接着做`, `Shift ${n} was over before its work was done, and the work went on`)],
    scan: [40, () => t('岑灯的班：认旧塔', 'Cen Deng’s shift: find the old mast')], heard: [46, () => t('三座旧塔都听清了', 'All three old masts had been heard')], echo: [58, () => t('认错了，它换了一座塔', 'It was the wrong mast, and the voice moved to another one')], 'scan-done': seal('岑灯', 'Cen Deng’s'),
    nest: [40, () => t('小回的班：哄卵', 'Echo’s shift: calm the eggs')], answered: [44, n => t(`第 ${n} 声敲对了`, `Knock ${n} was answered right`)], 'nest-down': [62, () => t('卵室塌了，重新搭，从头数', 'The nest was knocked down, set up again, and counted from the start')], 'nest-done': seal('小回', 'Echo’s'),
    light: [40, () => t('弦照的班：送光', 'Xianzhao’s shift: send the light')], glow: [56, () => t('一处灯芯充满了', 'One of the wicks was full')], 'wick-down': [60, () => t('一处灯芯被踩倒了', 'A wick was knocked over')], 'light-done': seal('弦照', 'Xianzhao’s'),
    bench: [40, () => t('零七的班：修台子', 'Zero-Seven’s shift: mend the bench')], cured: [54, n => t(`修好第 ${n} 处毛病`, `Fault ${n} was mended`)], slip: [50, () => t('装错一个零件，又拆了下来', 'A wrong part went in and had to come out again')], 'bench-down': [62, () => t('检修台倒了，重新支', 'The workbench was knocked down and set up again')], 'bench-done': seal('零七', 'Zero-Seven’s'),
    line: [40, () => t('山芽的班：守最后一条线', 'Sprout’s shift: hold the last line')], stomp: [48, () => t('老山往桥上踩了一脚', 'Old Mountain put a foot down on a bridge')], 'line-done': seal('山芽', 'Sprout’s'),
    'ally-guard': [50, () => t('岑灯的人赶来了', 'Cen Deng’s people came to help')], 'ally-swarm': [50, () => t('小回的姐姐赶来了', 'Echo’s sisters came to help')], 'ally-light': [50, () => t('弦照的同事赶来了', 'Xianzhao’s colleagues came to help')], 'ally-crew': [50, () => t('零七的工友赶来了', 'Zero-Seven’s crew came to help')],
    quiet: [84, () => t('五枚印盖齐，旧星门不再念旧命令', 'All five seals were set, and the old gate stopped reading out its orders')],
  },
}
/** The endless watch tells its waves in the same way. */
export const WATCH: Readonly<Record<string, Turn>> = {
  wave: [26, n => t(`第 ${n} 波来了`, `Wave ${n} came`)], held: [50, n => t(`守住第 ${n} 波`, `Wave ${n} was held`)], take: [34, n => t(`第 ${n} 波之后挑了一份补给`, `Supplies were chosen after wave ${n}`)],
}
