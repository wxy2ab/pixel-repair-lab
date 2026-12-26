// What the tasks from 56 on put on the field besides camps, turrets and soldiers. A thing with strength is a building of its own kind
// (`battle.erect`), everything else only stands there (`Spot.look`). Their figures are in `scene/things.ts`.
import { t, type Text } from './types'

export type ThingId = 'siding' | 'station' | 'relay' | 'nest' | 'echo' | 'buoy' | 'pier' | 'refuge' | 'machine' | 'lighthouse' | 'quarry' | 'shoulder' | 'landing' | 'post' | 'gunpit' | 'bed' | 'marker' | 'wick' | 'bench' | 'gate' | 'seal'
/** `r` is the radius a thing takes up on the ground, in metres. */
export const THINGS: Readonly<Record<ThingId, { name: Text; r: number; about: Text }>> = {
  siding: { name: t('岔道', 'Siding'), r: 3, about: t('接班车停在这里等着发车。', 'The shuttles wait here for their turn.') },
  station: { name: t('岗亭站', 'Gatehouse station'), r: 3, about: t('一盏灯、一条长凳、一块站牌。', 'A lamp, a bench and a sign.') },
  relay: { name: t('中继塔', 'Relay mast'), r: 2.4, about: t('把信号一站站传下去的铁架子，顶上有一盏小灯。', 'A mast that hands signals on, with a small lamp on top.') },
  nest: { name: t('卵室', 'Egg chamber'), r: 3, about: t('半透明的膜罩着一窝卵，里面有敲击声。', 'A translucent dome over a clutch of eggs. Something is knocking inside.') },
  echo: { name: t('回声台', 'Echo tower'), r: 2.6, about: t('三种形状的音叉，各唱一个音。', 'A tuning fork on a drum. Each of the three has a shape and a note of its own.') },
  buoy: { name: t('航标', 'Buoy'), r: 2, about: t('浮在断桥边上的灯。亮着，船才肯走。', 'A light at the edge of the broken bridge. Ships move only while it burns.') },
  pier: { name: t('码头', 'Pier'), r: 3.4, about: t('船靠在这里。', 'This is where ships tie up.') },
  refuge: { name: t('避难站', 'Shelter'), r: 2.8, about: t('等着一束光的小屋，窗子是黑的。', 'A hut that waits for a beam of light. Its windows are dark.') },
  machine: { name: t('停机装置', 'Idle machine'), r: 2.8, about: t('停了很久的旧设备，铭牌被人改过一个词。', 'A machine that has stood still for a long time. Somebody has changed one word on its plate.') },
  lighthouse: { name: t('旧灯塔', 'Old lighthouse'), r: 2.8, about: t('漆皮掉了大半，灯还亮着。', 'Most of the paint has come off, but the lamp still burns.') },
  quarry: { name: t('采石机', 'Quarry machine'), r: 3, about: t('隔一会儿就往山里凿一下。', 'Every now and then it takes another bite out of the mountain.') },
  shoulder: { name: t('老山的肩膀', 'Old Mountain’s shoulder'), r: 4, about: t('一块露在外面的山体，摸上去是温的。', 'A piece of the mountain that shows above ground. It is warm to the touch.') },
  landing: { name: t('落点', 'Landing site'), r: 4, about: t('石童会掉在这一圈里。', 'The stone children come down inside this circle.') },
  post: { name: t('阵地', 'Position'), r: 2.8, about: t('几排沙袋、两盏灯，几个人在里面守着。', 'Rows of sandbags, two lamps, and a few people who hold on.') },
  gunpit: { name: t('重炮炮位', 'Gun pit'), r: 3, about: t('一门架在坑里的重炮，声音盖过了一切。', 'A heavy gun in a pit. It drowns out everything else.') },
  bed: { name: t('睡眠圈', 'Sleeping circle'), r: 4, about: t('老山睡着的地方。踏进来的脚步，它都听得见。', 'Where Old Mountain sleeps. It hears every step inside.') },
  marker: { name: t('引航灯', 'Harbour light'), r: 2, about: t('打开对的那一盏，船才知道往哪儿靠。', 'A ship knows where to go once the right one is lit.') },
  wick: { name: t('灯芯', 'Wick'), r: 2.4, about: t('立在支架上的灯芯，接上光束才会充满。', 'A wick on a stand. It fills only while a beam is connected.') },
  bench: { name: t('检修台', 'Workbench'), r: 2.8, about: t('台面上摆着拆开的交班装置和一本缺了末页的手册。', 'A handover device in pieces and a manual without its last page.') },
  gate: { name: t('星门', 'Star gate'), r: 5, about: t('外圈有十二段灯。', 'Its rim has twelve lamps.') },
  seal: { name: t('交班印', 'Handover seal'), r: 1.6, about: t('五枚，每族一枚。', 'Five of them, one for each people.') },
}
