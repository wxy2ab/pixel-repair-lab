// What the hundred achievements bring: one thing of its own for each of them. Whatever can be seen in a battle is only for the eye.
// Every people has a set of its own (a flag, a lamp, a ring on the ground and two colours); flags, rings, lamps and radar rounds
// without a people may be worn by everybody. Nothing here gives away how the story ends: a reward is shown before it is earned.
import { t, type RaceId } from '../types'
import type { Reward, SHAPES, Slot } from './types'

type Pair = readonly [zh: string, en: string]
type Shape<S extends Slot> = (typeof SHAPES)[S][number]
interface More { race?: RaceId; text?: Pair }
/** Shape, colours, name, what it is. */
const make = <S extends Slot>(slot: S) => (id: string, shape: Shape<S>, colours: string, name: Pair, about: Pair, { race, text }: More = {}): Reward => {
  const [color, second] = colours.split(' ')
  return { id: slot + '-' + id, slot, ...race && { race }, name: t(...name), about: t(...about), look: { shape, color, ...second && { second } }, ...text && { text: t(...text) } }
}
const banner = make('banner'), halo = make('halo'), lamp = make('lamp'), sweep = make('sweep'), badge = make('badge'), page = make('page'), letter = make('letter'), tint = make('paint'), word = make('title')
const paint = (race: RaceId, id: string, colour: string, name: Pair, about: Pair) => tint(race + '-' + id, 'plain', colour, name, about, { race })
const title = (id: string, colour: string, name: Pair, about: Pair) => word(id, 'plain', colour, name, about)

export const REWARDS: readonly Reward[] = [
  // ---- the story and its stars
  badge('boots', 'boots', '#8f9a80 #5d6a66', ['新人胶靴', 'New Hand’s Boots'], ['第一晚发的，大了一号。', 'Issued on your first night, one size too large.']),
  title('stand-in', '#c9d3dc', ['代班人', 'The Stand-In'], ['谁想打个盹，会先看看你在不在。', 'Whoever wants a nap looks first to see whether you are around.']),
  banner('gate', 'gate', '#4f7ea6 #ecd9a8', ['守门人旗', 'The Keepers’ Flag'], ['深蓝的旗面，上面一扇门开着一条缝。', 'A gate that stands ajar, on dark blue cloth.'], { race: 'human' }),
  banner('choir', 'egg', '#8a74a8 #e2cf8f', ['合唱旗', 'The Choir’s Flag'], ['旗上画着一颗打拍子的蛋。', 'It shows an egg that is keeping time.'], { race: 'swarm' }),
  banner('gift', 'sun', '#c9a35a #f3ead0', ['晨光旗', 'Flag of First Light'], ['金线绣的小太阳，边角折得整整齐齐。', 'A small sun in gold thread, with all its corners neatly folded.'], { race: 'radiant' }),
  banner('service', 'gear', '#6d7b8c #d3a06a', ['检修旗', 'The Service Flag'], ['挂出来就是说：正在修，别催。', 'When it is out it means: repairs under way, please do not rush us.'], { race: 'dark' }),
  banner('hill', 'peak', '#94735f #d9cdb8', ['山影旗', 'Flag of the Hill'], ['一座山的侧影，看久了会觉得它在喘气。', 'The outline of a hill. Look long enough and it seems to breathe.'], { race: 'meteor' }),
  lamp('five', 'five', '#f0d9a0 #8fb0cc', ['五盏灯', 'Five Lamps'], ['五个灯座围成一圈，一盏接一盏地亮。', 'Five lamps in a ring that light up one after another.']),
  letter('lost-and-found', 'cendeng', '#e8c48f', ['失物招领', 'Lost and Found'], ['岑灯压在登记簿下面的便条。', 'A note Cen Deng has left under the register.'],
    { text: ['登记簿清完了。班车、蛋壳、一个写错的零，都有人领走。\n只剩一只左脚胶靴，放在我桌上。\n谁丢的，来拿。三点以后我都在。', 'The register is cleared. The shuttles, the eggshells, a zero in the wrong place: everything has been claimed.\nOnly one rubber boot is left, for the left foot. It is on my desk.\nWhoever lost it, come by. After three I am always here.'] }),
  title('instructor', '#d6c39a', ['战术教官', 'Tactics Instructor'], ['十道题，你都亲手解过一遍。', 'You have worked through all ten problems yourself.']),
  page('breakfast', 'breakfast', '#e4c79b #9db3a6', ['早饭', 'Breakfast'], ['一张桌子，椅子比上次多。', 'One table, and more chairs than last time.'], { text: ['粥煮多了。后来发现刚刚好。', 'There was too much porridge. Then it turned out to be just enough.'] }),
  page('rota', 'gate', '#8fa9c0 #e6d3a3', ['值班表', 'The Rota'], ['挂在门边的值班表，每一格都写着名字。', 'The rota beside the gate, with a name in every box.'], { text: ['第八十班，签到。表上没有空格了。', 'Shift eighty, signed in. There are no empty boxes left.'] }),
  page('star-river', 'stars', '#6f78a8 #efe4c0', ['星河', 'The Star River'], ['三十颗星，已经看得出一条河。', 'Thirty stars, and you can already make out a river.'], { text: ['岑灯说，数到三十，就会忘了自己在数。', 'By thirty, says Cen Deng, you forget that you are counting.'] }),
  badge('shift-book', 'book', '#b98f63 #ead9b5', ['半本夜班簿', 'Half a Shift Book'], ['写到一半，边角都卷了。', 'Half full, and dog-eared at every corner.']),
  banner('165', 'square', '#46567f #f0dca8', ['一百六十五', 'The Hundred and Sixty-Five'], ['星星绣得太密，几乎看不见底布。', 'There are so many stars on it that hardly any cloth shows.']),
  badge('gatekeeper', 'gate', '#cfa862 #4f6c88', ['守门人勋章', 'The Gatekeeper’s Medal'], ['一扇小铜门，真的能打开。', 'A small brass gate. It really opens.']),
  badge('receipt', 'iou', '#e6dcc0 #9a7f5c', ['签收单', 'Signed Receipts'], ['十张回执订在一起，张张有人签字。', 'Ten receipts stapled together, and somebody has signed every one.']),
  title('examiner', '#b9c6d8', ['出题人', 'The Examiner'], ['十道题全部满分，该轮到你出题了。', 'Full marks ten times over. It is your turn to set the questions.']),
  halo('five-posts', 'orbit', '#c7bfe0 #e6cf9b', ['五岗巡光', 'Five Posts'], ['五点光绕着核心走，隔得一样远。', 'Five lights walk around your core, always the same distance apart.']),
  lamp('lighthouse', 'beacon', '#dfe9f0 #a9bfd6', ['满天灯火', 'A Sky Full of Lamps'], ['一座小灯塔。每转一圈，天上好像就多几颗星。', 'A small lighthouse. With every turn a few more stars seem to come out.']),
  // ---- the radar
  badge('echo', 'radar', '#8db5c4 #3f5a68', ['第一圈回波', 'The First Echo'], ['屏幕上的第一个光点，描下来做成了徽章。', 'The first dot on your screen, traced and made into a badge.']),
  badge('good-advice', 'arrow', '#b7c7a8 #5f6f5b', ['听劝', 'A Good Listener'], ['箭头指了个方向，你还真去了。', 'The arrow pointed somewhere, and you actually went.']),
  badge('right-change', 'swap', '#d5b184 #6b7f95', ['一进一出', 'One In, One Out'], ['两支箭头，换得刚刚好。', 'Two arrows, and they changed places just in time.']),
  title('quick-change', '#d8a98e', ['说换就换', 'The Quick-Change Artist'], ['对面刚看懂你的阵容，你已经换了。', 'By the time they have understood your army, it is a different one.']),
  sweep('early', 'ticks', '#d8c48e #8a9bb0', ['快半拍', 'Half a Beat Early'], ['光圈边上带一排刻度，走得像秒针。', 'The edge of the ring carries a row of ticks and moves like a second hand.']),
  sweep('twin', 'double', '#8fb6d2 #cfe0ea', ['双圈', 'Twin Rings'], ['两道光圈一前一后扫出去。', 'Two rings run out, one right behind the other.']),
  badge('night-eye', 'eye', '#a99bc9 #2f3350', ['夜眼', 'Night Eye'], ['有东西不想被看见。你看见了。', 'Something did not want to be seen. You saw it.']),
  sweep('plain', 'ring', '#e8e2d0', ['细圈', 'The Fine Line'], ['一道干净的细光圈，别的什么都没有。', 'One clean, thin ring of light, and nothing else.']),
  title('roll-caller', '#c4b2d6', ['点名的人', 'The Roll Caller'], ['点到谁，谁就得出列。', 'Whoever is called has to step forward.']),
  sweep('spokes', 'spokes', '#c79a66 #e6d8bd', ['十二辐', 'Twelve Spokes'], ['光圈里多了十二根辐条，像一只不着急的轮子。', 'Twelve spokes inside the ring, like a wheel that takes its time.']),
  sweep('broken', 'dots', '#b3a0b8 #d99f83', ['断续回波', 'Broken Signal'], ['光圈碎成一粒一粒，但一粒都没丢。', 'The ring comes in dots, and not one of them is missing.']),
  page('natural-enemies', 'radar', '#9bb8b3 #d6b27e', ['谁怕谁', 'Who Fears Whom'], ['一张画满箭头的纸。', 'A sheet of paper covered in arrows.'], { text: ['谁也赢不了所有人。画到最后，箭头接回了第一个。', 'Nobody beats everybody. The last arrow ends where the first one began.'] }),
  badge('sky-watch', 'wing', '#aebfd4 #59708c', ['防空哨', 'Sky Watch'], ['值这一班的人，脖子都酸。', 'Whoever stands this watch gets a stiff neck.']),
  title('my-shift', '#a9c4bd', ['这班我来', 'My Shift Now'], ['副官把椅子让给你，还先擦了一遍。', 'The aide has given you the chair, and wiped it first.']),
  sweep('five', 'petals', '#cbbcea #e6cf9b', ['五瓣回波', 'Five Petals'], ['光圈张开成五瓣，一族一瓣。', 'The ring opens into five petals, one for each people.']),
  // ---- the gate, the places and the wounded
  halo('twelve', 'twelve', '#ecd6a0 #7f8ea3', ['十二盏小灯', 'Twelve Small Lamps'], ['核心周围的地上，亮着十二盏小灯。', 'Twelve small lamps burn on the ground around your core.']),
  badge('every-brick', 'wall', '#b98a72 #e0cdb6', ['一块不少', 'Every Brick'], ['有人数过了，一块不少。', 'Somebody has counted them. All there.']),
  letter('last-glimmer', 'cendeng', '#d6a874', ['划掉的半句', 'The Crossed-Out Line'], ['从值班记录上裁下来的一条。', 'A strip cut out of the watch log.'],
    { text: ['充满的时候，核心上只剩一格亮。我盯着那一格，没敢眨眼。\n记录上写的是：星门充能完成。\n后面半句我划掉了。写的是：我怕。', 'When the gate was full, a single bar of the core was still lit. I watched that bar and did not blink.\nThe log says: gate charged.\nI crossed out the rest of the line. It said: I was afraid.'] }),
  banner('relay', 'long', '#7f9a94 #e4d2a6', ['接力长幡', 'The Relay Streamer'], ['一条长幡用五块布拼成，五种针脚。', 'A long streamer made of five pieces of cloth, each with stitches of its own.']),
  badge('first-flag', 'flag', '#c98f70 #e9dcc4', ['第一面旗', 'First Flag'], ['插得有点歪，但是插住了。', 'It stands a little crooked, but it stands.']),
  banner('three', 'pennant', '#c0876a #cfd6dc', ['三联旗', 'Three Pennants'], ['一根旗杆挂三面小旗，风大的时候会互相打。', 'Three pennants on one pole. In a strong wind they slap each other.']),
  title('not-yours', '#bfa7a0', ['去拿回来的人', 'Went and Got It Back'], ['丢了东西，你会自己跑一趟。', 'When something goes missing you go and fetch it yourself.']),
  letter('two-minutes', 'xiaohui', '#c2cb98', ['一百二十拍', 'A Hundred and Twenty Beats'], ['小回敲在蛋壳上的信，有人替它抄了下来。', 'Echo knocked this letter on an eggshell, and somebody wrote it down.'],
    { text: ['你守了整整两分钟！我拿脚打的拍子，一百二十下。\n他们冲上来的时候，你一点没乱。我漏了一拍。\n不许告诉别人。', 'Two whole minutes! I tapped them out with my foot, a hundred and twenty beats.\nWhen they came charging in, you never lost the time. I did. One beat.\nDon’t you dare tell anybody.'] }),
  badge('builder', 'hammer', '#a9a18f #6a5a49', ['四级工', 'Level Four Builder'], ['锤柄已经磨得发亮。', 'The handle is worn smooth.']),
  badge('lending-hand', 'hand', '#d3bfa2 #6f8196', ['搭把手', 'A Helping Hand'], ['他们本来只是路过。', 'They were only passing by.']),
  badge('field-medic', 'cross', '#c7d8d3 #6f948f', ['阵地医生', 'Field Doctor'], ['药箱是一团会飘的云。', 'The first-aid box is a cloud, and it drifts.']),
  badge('front-door', 'portal', '#8f9fce #d9c9a0', ['前门钥匙', 'Front Door Key'], ['少走半张地图，省下的时间正好系鞋带。', 'Half a map closer. That leaves time to tie your laces.']),
  letter('double-entry', 'xianzhao', '#ebe0b4', ['两笔入账', 'Two Entries'], ['从弦照的账簿上裁下来的一页，裁得很直。', 'A page from Xianzhao’s ledger, cut out very straight.'],
    { text: ['今日入账两笔，来路不同，均已核对。\n无利息，无手续费。账面好看得令人不安，于是又核对了一遍。\n仍然无误。此页请您留存。', 'Two entries today, from different sources, both of them checked.\nNo interest and no fees. The books looked so well that I grew uneasy and checked them again.\nThey are still correct. Kindly keep this page.'] }),
  letter('stone-children', 'shanya', '#c9b5dc', ['到家了', 'They Are Home'], ['山芽捎来的口信。', 'A message from Sprout.'],
    { text: ['三个都到家啦！最小的那个一路问我还有多远。\n我说：刚才出的门，现在就到。它算了算，说我骗人。\n老山翻了个身，把暖和的那边让给它们了。', 'All three are home! The smallest one kept asking how far it was.\nI said: we left just now, so we will be there any moment. It worked that out and called me a liar.\nOld Mountain has rolled over and left them the warm side.'] }),
  page('footprints', 'bridge', '#a59a8c #cfd9e2', ['环上的脚印', 'Footprints on the Ring'], ['一座桥，桥面上全是来回的脚印。', 'A bridge covered in footprints that go both ways.'], { text: ['十二个地方都去过了。最难走的是回程，手里拿着东西。', 'You have been to all twelve. The way back was the hardest, with your hands full.'] }),
  // ---- one set for each people
  paint('human', 'silver', '#c5d0da', ['夜班银', 'Night-Shift Silver'], ['星环卫队的灯带换成月光一样的银灰。', 'The lights of the Ring Guard turn a silver grey, like moonlight.']),
  lamp('lantern', 'lantern', '#e6b36a #53708a', ['岗亭提灯', 'The Sentry’s Lantern'], ['挂在核心旁边的旧提灯，灯油是满的。', 'An old lantern beside your core. Somebody has filled it up.'], { race: 'human' }),
  halo('sentry', 'ring', '#8fb2cf #dfe6ec', ['巡夜的路', 'The Night Round'], ['核心周围一圈路，被脚步磨得发亮。', 'A path around your core, worn bright by somebody’s rounds.'], { race: 'human' }),
  page('gatehouse', 'gatehouse', '#7d93ab #e8c990', ['岗亭', 'The Gatehouse'], ['夜里三点的岗亭，窗户亮着。', 'The gatehouse at three in the morning, with a light in the window.'], { text: ['茶凉了，门关着，人都在。', 'The tea is cold, the door is shut, and everybody is here.'] }),
  paint('human', 'amber', '#dba865', ['晚灯橙', 'Late-Lamp Amber'], ['星环卫队的灯带换成深夜窗口的暖橙。', 'The lights of the Ring Guard turn the warm amber of a window late at night.']),
  paint('swarm', 'ochre', '#d0c283', ['茧壳黄', 'Cocoon Ochre'], ['虫群身上的光斑换成干茧壳的颜色。', 'The glow of the Swarm takes on the colour of dry cocoons.']),
  lamp('egg', 'egg', '#cfc48d #7c668f', ['发亮的蛋', 'The Glowing Egg'], ['一颗发亮的蛋，里面有人在翻身。', 'An egg that glows. Somebody inside is turning over.'], { race: 'swarm' }),
  halo('lullaby', 'waves', '#a992c4 #e0d2a0', ['摇篮曲', 'Lullaby'], ['一圈圈声波从核心漾开，合着拍子。', 'Rings of sound spread from your core, slowly and in time.'], { race: 'swarm' }),
  page('nest', 'nest', '#8c7aa6 #d9c987', ['虫巢', 'The Nest'], ['一窝蛋，刚刚安静下来。', 'A clutch of eggs that has only just quietened down.'], { text: ['几千个小家伙挤在一起。有一个踢了被子。', 'Thousands of little ones, all in one heap. One of them has kicked off the blanket.'] }),
  paint('swarm', 'violet', '#a48dc6', ['菌伞紫', 'Mushroom Violet'], ['虫群身上的光斑换成巨菇伞底的灰紫。', 'The glow of the Swarm turns the greyish violet on the underside of giant mushrooms.']),
  paint('radiant', 'dew', '#88c0bb', ['晨露青', 'Dew Teal'], ['光辉族的光换成清晨露水的青色。', 'The light of the Radiants turns the teal of early dew.']),
  lamp('prism', 'prism', '#b7d9dc #e7c98a', ['慢转的棱镜', 'The Slow Prism'], ['一块慢慢转的棱镜，往地上撒光斑。', 'A prism that turns slowly and scatters light over the ground.'], { race: 'radiant' }),
  halo('corona', 'petals', '#e0b96f #8fb9b6', ['日冕', 'Corona'], ['一圈光的花瓣在核心周围铺开。', 'Petals of light lie spread around your core.'], { race: 'radiant' }),
  page('lanterns', 'lanterns', '#d9bd7e #7f9fb0', ['灯廊', 'The Hall of Lanterns'], ['一条长廊，灯挂到看不见头。', 'A long hall with lanterns as far as the eye can see.'], { text: ['借出去的每一盏都有编号。有个编号旁边，画了张笑脸。', 'Every lamp that was ever lent has a number. Next to one of the numbers there is a smile.'] }),
  paint('radiant', 'dusk', '#cba196', ['晚霞灰', 'Dusk Rose'], ['光辉族的光换成日落以后天边的颜色。', 'The light of the Radiants turns the dusty rose of the sky after sunset.']),
  paint('dark', 'coolant', '#7f9dbd', ['冷却液蓝', 'Coolant Blue'], ['暗械的指示灯换成冷却液的灰蓝。', 'The lamps of the machines turn the greyish blue of coolant.']),
  lamp('gear', 'gear', '#c79a62 #6b7684', ['备用齿轮', 'The Spare Gear'], ['一盏装在旧齿轮上的工作灯，转起来不出声。', 'A work lamp on an old gear. It turns without a sound.'], { race: 'dark' }),
  halo('cogs', 'teeth', '#b98f62 #9fb0bf', ['咬合', 'In Mesh'], ['地上一圈齿纹，一齿咬着一齿。', 'A ring of teeth on the ground, each of them fitting the next.'], { race: 'dark' }),
  page('dock', 'dock', '#7a8794 #d09a6c', ['检修坞', 'The Service Dock'], ['灯全开着，没有一样东西放歪。', 'All the lights are on, and nothing lies crooked.'], { text: ['工具按编号挂好。最后一个钩子上，挂着一只茶杯。', 'The tools hang in the order of their numbers. On the last hook there is a teacup.'] }),
  paint('dark', 'brass', '#b08d52', ['旧黄铜', 'Old Brass'], ['暗械的指示灯换成磨旧的黄铜色。', 'The lamps of the machines take on the colour of well-worn brass.']),
  paint('meteor', 'ash', '#b4aea3', ['火山灰', 'Volcanic Ash'], ['陨岩族身上的熔纹冷成灰白。', 'The glow in the stones cools down to a pale ash.']),
  lamp('ember', 'ember', '#d27f55 #6d5f59', ['余烬盆', 'The Bowl of Embers'], ['一盆不会灭的炭火，走近了有点暖。', 'A bowl of embers that never goes out. It is a little warmer next to it.'], { race: 'meteor' }),
  halo('strata', 'strata', '#a88b7d #7d7a86', ['岩层', 'Rings of Stone'], ['岩层一圈套一圈，最里面那圈一万岁。', 'One layer of stone inside another. The innermost is ten thousand years old.'], { race: 'meteor' }),
  page('mountain', 'mountain', '#8d8196 #c99a75', ['一座山', 'A Mountain'], ['一座很大的山，肩膀上有一点光。', 'A very large mountain with a speck of light on its shoulder.'], { text: ['别人说这是山。山芽说，这是爷爷的背影。', 'Other people call it a mountain. Sprout says it is Grandfather, seen from behind.'] }),
  paint('meteor', 'clay', '#bc735a', ['赤陶', 'Terracotta'], ['陨岩族身上的熔纹换成烧过的陶土色。', 'The glow in the stones turns the colour of fired clay.']),
  // ---- command, and what happens to bodies
  title('first-push', '#c6b79c', ['推第一个的人', 'Only Pushed the First'], ['后面那些，真不是你推的。', 'All the others really were not your doing.']),
  badge('one-way', 'rocket', '#b3a5c2 #dcc8a0', ['单程票', 'One-Way Ticket'], ['只印了去程。', 'Only the way out is printed on it.']),
  letter('caught', 'laoshan', '#aba0c4', ['三个字', 'One Word'], ['老山很少写信。这一封，山芽没有翻译。', 'Old Mountain seldom writes. Sprout has not translated this one.'], { text: ['接住了。', 'Caught.'] }),
  badge('broken-shield', 'shield', '#93a4b5 #d0a57a', ['裂开的盾', 'The Cracked Shield'], ['裂缝从正中间开始。', 'The crack starts right in the middle.']),
  title('eyes-behind', '#9fb3c6', ['背后有眼', 'Eyes in the Back'], ['从后面过来的人，不用拍你的肩膀。', 'Nobody who comes up behind you has to tap you on the shoulder.']),
  badge('first-drill', 'cup', '#d8bb7c #7f6a4c', ['第一只奖杯', 'The First Cup'], ['喝水太小，喝茶刚好。', 'Too small for water, just right for tea.']),
  badge('summit', 'peak', '#b8c4d2 #7d8898', ['登峰', 'The Summit'], ['背面写着：下来的时候慢一点。', 'On the back it says: take your time on the way down.']),
  title('old-hand', '#b7ab98', ['老兵', 'The Old Hand'], ['学新招，不用换新人。', 'Nobody has to be new to learn something new.']),
  badge('two-stars', 'stars', '#e2d09a #8791b5', ['双星', 'Twin Stars'], ['两颗星，谁也没等谁。', 'Two stars, and neither of them waited for the other.']),
  letter('inspection', 'lingqi', '#dca392', ['检修报告', 'Inspection Report'], ['零七填好的表格，每一栏都没空着。', 'A form filled in by Zero-Seven, with no box left empty.'],
    { text: ['对象：核心，六级。异常：无。\n建议：等待下一道工序。……没有下一道工序了。\n备注：检修员在旁边多停留了四分钟。原因：运转的声音好听。', 'Item: core, level six. Faults: none.\nRecommendation: wait for the next procedure. ... There is no next procedure.\nRemark: the inspector stayed beside it for four more minutes. Reason: it makes a pleasant sound.'] }),
  badge('extension', 'wrench', '#9fb0ae #c79a68', ['扩建许可', 'Building Permit'], ['一共盖了四个章，最后一个盖在扳手上。', 'Stamped four times, the last time on the wrench itself.']),
  halo('twenty-steps', 'steps', '#9dbdb5 #c4b494', ['二十级台阶', 'Twenty Steps'], ['台阶从核心往外铺开，一级是一样本事。', 'Steps lead down from your core on all sides, one for everything you can do.']),
  banner('commander', 'swallow', '#3f5a5c #e2c48c', ['燕尾指挥旗', 'The Swallowtail'], ['旗尾分两叉，旗杆只有你一个人握过。', 'A flag with a forked tail. Nobody but you has ever held the pole.']),
  title('came-back', '#d6ab7f', ['还没到最后', 'Not Over Yet'], ['核心上每一道裂缝，你都记得。', 'You remember every single crack in that core.']),
  title('on-site', '#dcd0b0', ['在场的人', 'The One on the Spot'], ['问起这是谁干的，大家都指着你。', 'Ask who did it, and everybody points at you.']),
  // ---- free battles and the endless watch
  badge('six-planets', 'planet', '#a7b7ce #c99f7e', ['六座星球', 'Six Planets'], ['口袋里还有六种不一样的沙子。', 'There are six kinds of sand in your pockets.']),
  title('five-peoples', '#e4cb8f', ['五族统帅', 'Commander of Five Peoples'], ['五种口音，你都喊得动集合。', 'You can call everybody together in five accents.']),
  sweep('weather', 'waves', '#93b8b0 #d8c7a4', ['天象波纹', 'Weather Rings'], ['光圈像水面一样起伏，记着你走过的九种天。', 'The ring ripples like water and remembers nine kinds of weather.']),
  title('every-name', '#cdbfe0', ['叫得出名字的人', 'Knows Every Name'], ['五十张脸，一张都没叫错。', 'Fifty faces, and you have not got one of them wrong.']),
  badge('classroom', 'chair', '#bd9f7c #586a7c', ['第一排的椅子', 'A Seat in the Front Row'], ['十五堂课，堂堂都到。', 'Fifteen lessons, and you have not missed one.']),
  title('all-grades', '#a8bcc9', ['五档全过', 'Passed Every Grade'], ['从见习到传说，卷子都交了。', 'From cadet to legend, every paper handed in.']),
  badge('first-round', 'clock', '#c9c1ad #6d7a8d', ['第一轮', 'The First Round'], ['指针走完一圈，你还在岗上。', 'The hand has gone all the way round, and you are still at your post.']),
  letter('guests', 'cendeng', '#c49a7c', ['访客登记', 'The Visitors’ Book'], ['岑灯撕下来的一页登记簿。', 'A page that Cen Deng has torn out of the visitors’ book.'],
    { text: ['第十波。来的那几个很高，不说话，也不看值班表。\n我按规矩请他们登记，没人理我。你比我快。\n我替他们填好了：来过，走了。', 'Tenth wave. The tall ones said nothing and never looked at the rota.\nI asked them to sign in, as the rules say. Nobody answered. You were quicker than I was.\nI have filled it in for them: came, went.'] }),
  lamp('candle', 'candle', '#f3e6c4 #8d7f9e', ['天亮前的蜡烛', 'The Candle before Dawn'], ['烧过了二十波，还剩一指高。', 'It has burned through twenty waves, and a finger’s breadth is left.']),
  halo('rota', 'dashes', '#e7dfcc #8aa7a5', ['轮值环', 'The Rota Ring'], ['五段光轮流亮。前一段熄灭之前，下一段已经亮了。', 'Five arcs take turns to shine. None goes out before the next is lit.']),
]
export const rewardById: ReadonlyMap<string, Reward> = new Map(REWARDS.map(o => [o.id, o]))
