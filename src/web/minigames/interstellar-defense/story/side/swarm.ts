// What is said in the two errands and the two trials of the swarm: three clutches that somebody takes for bombs, a song two nests sing at
// each other, a night of cannon fire, and the lesson before the first verse.
import { t } from '../../types'
import type { Script } from '../types'

export const SWARM_SIDE: readonly Script[] = [
  { n: 58,
    about: t('三窝卵分开孵，卫队以为里面装的是炸弹。', 'Three clutches lie in three places, and the Ring Guard takes them for bombs.'),
    brief: [
      { who: 'xiaohui', mood: 'glad', look: { spot: 'nest0' }, say: t('嘘。一、二、三，三窝都在敲。快孵出来了。', 'Shh. One, two, three, all three clutches are knocking. They are nearly out.') },
      { who: 'crew', mood: 'calm', look: 'own', say: t('分开放，每一窝都晒得到。', 'We keep them apart, so that every clutch gets its share of warmth.') },
      { who: 'xiaohui', mood: 'amused', look: 'foe', say: t('外面的人说里面是炸弹。哪有炸弹会打嗝的。', 'The people out there say they are bombs. Who has ever heard of a bomb with hiccups?') },
      { who: 'xiaohui', mood: 'worried', look: 'front', say: t('他们一队一队来，走到一半还会改主意。脚步一拐弯，我就听得见。', 'They come party by party, and some change their minds halfway. I can hear it when the footsteps turn.') },
      { who: 'xiaohui', mood: 'worried', say: t('门关着，母后听不见。丢一窝，我还唱得下去。丢两窝，我就不知道了。', 'The gate is shut and Mother can’t hear us. With one clutch gone I could still sing. With two, I don’t know.') },
      { who: 'xiaohui', mood: 'calm', say: t('那就一窝都别丢。跟着我数，拍子要准。', 'Then we lose none. Count along with me, and keep the beat.') },
    ],
    calls: [
      { id: 'party', when: { on: 'task', id: 'party', n: 1 }, lines: [{ who: 'xiaohui', mood: 'worried', say: t('有脚步！整整齐齐的，冲着蛋去了。', 'Footsteps! Very tidy ones, and they’re heading for the eggs.') }] },
      { id: 'beaten', when: { on: 'task', id: 'beaten', n: 1 }, lines: [{ who: 'xiaohui', mood: 'glad', say: t('这一队走不动了。里面还在敲，一下没乱。', 'That party has had enough. The knocking goes on, not one beat out of place.') }] },
      { id: 'turn', must: true, when: { on: 'task', id: 'turn', n: 1 }, lines: [{ who: 'xiaohui', mood: 'worried', look: { spot: 'party2' }, say: t('等等，拐弯了！他们换了一窝。', 'Wait, they’ve turned! They are after another clutch now.') }] },
      { id: 'again', when: { on: 'task', id: 'turn', n: 2 }, lines: [{ who: 'xiaohui', mood: 'worried', look: { spot: 'party5' }, say: t('又拐弯了！这帮人走路都没个准拍子。', 'Turning again! Those people can’t even keep a beat when they walk.') }] },
      { id: 'lost', must: true, when: { on: 'task', id: 'lost', n: 1 }, lines: [{ who: 'crew', mood: 'grave', say: t('少了一个声音。', 'One voice is missing.') }, { who: 'xiaohui', mood: 'worried', say: t('……剩下的，敲响一点。', '... The rest of you, knock a bit louder.') }] },
      { id: 'both', when: { on: 'task', id: 'party', n: 5 }, lines: [{ who: 'xiaohui', mood: 'worried', say: t('又来两队！我的耳朵不够用了。', 'Two more parties! I haven’t got enough ears for this.') }] },
    ],
    lost: {
      nests: [{ who: 'xiaohui', mood: 'grave', say: t('只剩一窝在敲了。下次脚步一拐弯，我们的人也得跟着拐。', 'Only one clutch is still knocking. Next time, when the footsteps turn, we have to turn as well.') }],
      core: [{ who: 'crew', mood: 'grave', say: t('家塌了，孵出来睡哪里呢。留几个看家的。', 'The nest itself is gone. Where would they sleep? Somebody has to stay at home.') }],
      any: [{ who: 'xiaohui', mood: 'grave', say: t('拍子断了。从头数。', 'We have lost the beat. Count again from the start.') }],
    },
    won: [
      { stars: 3, lines: [{ who: 'xiaohui', mood: 'glad', say: t('三窝，一个都没少！破壳的时候，全在同一拍上。', 'All three, and nobody missing! They all cracked on the very same beat.') }, { who: 'crew', mood: 'warm', say: t('我数过了。', 'I have counted.') }] },
      { heard: 'lost', lines: [{ who: 'xiaohui', mood: 'warm', say: t('孵出来了。它们一出来就问，另外那几个呢。', 'They are out. The first thing they asked was where the others are.') }, { who: 'crew', mood: 'grave', say: t('给它们留着位置。', 'We are keeping a place for them.') }] },
      { lines: [{ who: 'xiaohui', mood: 'glad', say: t('孵出来了！吵死了，真好。', 'They are out! What a noise. How lovely.') }] },
    ],
    page: { item: t('一张孵化温度表', 'A temperature chart for the eggs'), note: t('最暖的那一格不是我们填的，上面盖着一个会发光的印。半夜是谁来给蛋盖过被子？', 'The warmest square wasn’t filled in by us. It carries a stamp that glows. Who came by at night to tuck the eggs in?') } },

  { n: 59,
    about: t('陨坑两边各有一窝虫群在唱歌，谁都说对面抢拍。', 'Two nests are singing on either side of the crater, and each says the other one comes in too early.'),
    brief: [
      { who: 'xiaohui', mood: 'worried', look: 'foe', say: t('陨坑对面也有人在唱，每次都早一拍。烦死了。', 'Somebody is singing across the crater, and they come in early every single time. It’s driving me mad.') },
      { who: 'crew', mood: 'calm', say: t('那边也是一窝。', 'They are a nest too.') },
      { who: 'xiaohui', mood: 'calm', look: 'field', say: t('那更得唱准！三座回声台，一座圆的，一座三角的，一座方的，要按顺序响。', 'All the more reason to get it right! Three echo towers, a circle, a triangle and a square, and they have to ring in order.') },
      { who: 'xiaohui', mood: 'calm', look: { spot: 'echo0' }, say: t('占下旁边的据点，台子自己会响。没轮到就响，它会闹脾气，好一会儿不出声。', 'Take the place beside it, and a tower rings by itself. Let it ring out of turn, and it sulks for a while.') },
      { who: 'xiaohui', mood: 'warm', say: t('顺序写在单子上，形状也画好了。听不见的，看着也能唱。', 'The order is on your list, and I have drawn the shapes. If you cannot hear it, you can sing it by looking.') },
    ],
    calls: [
      { id: 'early', when: { on: 'time', at: 14 }, lines: [{ who: 'xiaohui', mood: 'worried', look: 'foe', say: t('听，又早了一拍。', 'There, one beat early again.') }, { who: 'xiaohui', mood: 'calm', say: t('怪了，每次都早在同一个地方。', 'Funny. It is always at the same spot.') }] },
      { id: 'right', when: { on: 'task', id: 'right', n: 1 }, lines: [{ who: 'xiaohui', mood: 'glad', say: t('对！就是这个音。', 'Yes! That’s the note.') }] },
      { id: 'wrong', must: true, when: { on: 'task', id: 'wrong', n: 1 }, lines: [{ who: 'xiaohui', mood: 'worried', say: t('不对不对，还没轮到它。', 'No, no, it wasn’t its turn yet.') }, { who: 'xiaohui', mood: 'calm', say: t('让它歇一会儿，轮到了再敲。', 'Let it rest, and ring it again when its turn comes.') }] },
      { id: 'two', when: { on: 'task', id: 'right', n: 2 }, lines: [{ who: 'xiaohui', mood: 'glad', say: t('两个了！还差最后一个形状。', 'Two of them! One more shape to go.') }] },
    ],
    lost: {
      late: [{ who: 'xiaohui', mood: 'grave', say: t('时间到了，歌还卡在半路。下一队可以先集合，不用等上一队回来。', 'Time is up, and the song is stuck halfway. The next party can gather while the last one is still out.') }],
      core: [{ who: 'crew', mood: 'grave', say: t('先别唱了，家要紧。', 'Stop singing for now. Home comes first.') }],
      any: [{ who: 'xiaohui', mood: 'grave', say: t('没唱完。从第一个音重来。', 'We didn’t get to the end. Once more from the first note.') }],
    },
    won: [
      { stars: 3, lines: [{ who: 'xiaohui', mood: 'glad', say: t('一遍就唱对了！对面那一拍，正好落在我们停下来的地方。', 'Right the first time! And that beat of theirs falls just where we stop.') }, { who: 'crew', mood: 'warm', say: t('那是人家在接你。', 'They were answering you.') }] },
      { lines: [{ who: 'xiaohui', mood: 'glad', say: t('三座都响了。早的那一拍，正好填进我们停下来的地方。', 'All three are ringing. That early beat fits right into the place where we stop.') }, { who: 'xiaohui', mood: 'warm', say: t('原来那里是空着等人接的。', 'So the gap was there for somebody to come in.') }] },
    ],
    page: { item: t('一张两个声部的谱子', 'A score in two parts'), note: t('上面一行是我们的，下面一行不是。中间空着一拍，旁边写着：到你了。', 'The top line is ours. The bottom one isn’t. Between them one beat is left empty. Beside it somebody has written: your turn.') } },

  { n: 68,
    about: t('三门重炮响了一整夜，小回听不见自己的声音。', 'Three heavy guns have been going all night, and Echo cannot hear a note of what is being sung.'),
    brief: [
      { who: 'xiaohui', mood: 'worried', look: 'own', say: t('咚、咚咚——轰！听，又被它盖掉了。', 'Knock, knock-knock, BOOM! Hear that? Drowned out again.') },
      { who: 'crew', mood: 'calm', look: { spot: 'gun0' }, say: t('一共三门。陨坑两边各一门，后面还有一门。', 'There are three. One on either side of the crater, and one further back.') },
      { who: 'cendeng', mood: 'calm', look: 'foe', say: t('开炮是给新兵壮胆的。天亮就停。', 'The guns are there to give the new ones courage. They stop at dawn.') },
      { who: 'xiaohui', mood: 'worried', say: t('等到天亮，蛋壳都震裂了！', 'By dawn every shell in here will have a crack in it!') },
      { who: 'crew', mood: 'grave', look: { spot: 'pit0' }, say: t('老坑要留一座。孩子们回来，得认得路。', 'Keep one of the old pits. The children have to find their way home.') },
    ],
    calls: [
      { id: 'beat', when: { on: 'time', at: 15 }, lines: [{ who: 'xiaohui', mood: 'worried', look: 'foe', say: t('六秒多一声，一点拍子都没有！', 'One every six seconds and a bit. That’s no beat at all!') }] },
      { id: 'hush', when: { on: 'task', id: 'hush', n: 1 }, lines: [{ who: 'xiaohui', mood: 'glad', say: t('停了一门！刚才那个高音，你们听见没有？', 'One of them has stopped! Did you hear that high note just now?') }] },
      { id: 'pit', must: true, when: { on: 'task', id: 'pit', n: 1 }, lines: [{ who: 'crew', mood: 'grave', say: t('塌了一座老坑。', 'One of the old pits has caved in.') }, { who: 'xiaohui', mood: 'worried', say: t('另一座可不能再塌了。', 'Not the other one, please.') }] },
      { id: 'two', when: { on: 'task', id: 'hush', n: 2 }, lines: [{ who: 'xiaohui', mood: 'glad', say: t('两门了。就剩一门还在嚷嚷。', 'Two of them. Only one is still shouting.') }] },
    ],
    lost: {
      pits: [{ who: 'crew', mood: 'grave', say: t('老坑一座都没了。先把家门口清干净，再去管炮。', 'Not one of the old pits is left. Clear our own doorstep first, and then see to the guns.') }],
      late: [{ who: 'xiaohui', mood: 'grave', say: t('时间到了，炮还在响。一门一门来，先近的，后远的。', 'Time is up, and they are still at it. One after the other, the close ones first.') }],
      core: [{ who: 'crew', mood: 'grave', say: t('家没守住。炮再响，也没人听了。', 'We have lost our home. Now nobody is left to mind the noise.') }],
      any: [{ who: 'xiaohui', mood: 'grave', say: t('轰。又是轰。再来一次。', 'Boom. And boom again. Let us try once more.') }],
    },
    won: [
      { stars: 3, lines: [{ who: 'xiaohui', mood: 'calm', say: t('这么快就安静了。喂——', 'So quiet, and so soon. Hello...') }, { who: 'xiaohui', mood: 'glad', say: t('……喂——。听见了吗？那是我，是我的回声！', '... hello ... Did you hear that? That was me. That was my echo!') }] },
      { lines: [{ who: 'xiaohui', mood: 'calm', say: t('嘘。喂——', 'Shh. Hello...') }, { who: 'xiaohui', mood: 'warm', say: t('……喂——。是我的回声。我还是头一回听见。', '... hello ... That’s my echo. I have never heard it before.') }] },
    ],
    page: { item: t('一枚空炮弹壳，里面塞着棉花', 'An empty shell case stuffed with cotton wool'), note: t('炮手的耳朵里也塞着棉花，原来他们也嫌吵。还有，回声比我唱的多了一拍。', 'The gunners had cotton wool in their ears too, so it was too loud for them as well. And another thing: my echo has one beat more than I sang.') } },

  { n: 69,
    about: t('今晚由幼虫来唱，得先把整节歌教会。', 'Tonight the young ones do the singing, and first somebody has to teach them the verse.'),
    brief: [
      { who: 'xiaohui', mood: 'calm', look: 'own', say: t('门那边还是没有声音。母后没唱完的，今晚我们接着唱。', 'Still not a sound from behind the gate. What Mother didn’t finish, we’ll sing tonight.') },
      { who: 'crew', mood: 'worried', say: t('可它们连第一句都抢拍。', 'But they come in early on the very first line.') },
      { who: 'xiaohui', mood: 'calm', look: { spot: 'camp0' }, say: t('那就教。刺虫三课，犀角虫三课。', 'Then teach them. Three lessons for the stingers, and three for the rhinos.') },
      { who: 'crew', mood: 'worried', look: 'foe', say: t('暗械又来量桥了，叮叮当当的，这怎么上课。', 'The machines are measuring the bridge again. Clink, clank. How is anybody supposed to learn with that going on?') },
      { who: 'xiaohui', mood: 'calm', look: 'front', say: t('一节歌四分钟。唱完之前，谁都不许早退。', 'One verse takes four minutes. Nobody leaves before it is over.') },
    ],
    calls: [
      { id: 'one', when: { on: 'task', id: 'stinger', n: 1 }, lines: [{ who: 'xiaohui', mood: 'calm', look: { spot: 'camp0' }, say: t('刺虫第一课学完了。再来！', 'The stingers have finished lesson one. Again!') }] },
      { id: 'stinger', when: { on: 'task', id: 'stinger', n: 3 }, lines: [{ who: 'xiaohui', mood: 'glad', look: { spot: 'camp0' }, say: t('刺虫三课全会了！小嗓子尖尖的。', 'The stingers know all three lessons! Such sharp little voices.') }] },
      { id: 'rhino', when: { on: 'task', id: 'rhino', n: 3 }, lines: [{ who: 'xiaohui', mood: 'glad', look: { spot: 'camp1' }, say: t('犀角虫三课全会了。地板在抖。', 'The rhinos know all three lessons. The floor is shaking.') }] },
      { id: 'charge', when: { on: 'task', id: 'charge' }, lines: [{ who: 'xiaohui', mood: 'glad', look: 'front', say: t('犀角虫那一下，桥那头都听见了！', 'They must have heard that rhino at the far end of the bridge!') }] },
      { id: 'cloud', when: { on: 'task', id: 'cloud' }, lines: [{ who: 'crew', mood: 'warm', look: 'front', say: t('刺虫的尾音，收得真好。', 'The stingers let that last note fade so well.') }] },
    ],
    lost: {
      late: [{ who: 'xiaohui', mood: 'grave', say: t('歌该收尾了，还有一课没上完。下次先上课，再盖房子。', 'The verse should be over, and one lesson is not. Next time it is lessons first, houses later.') }],
      short: [{ who: 'xiaohui', mood: 'grave', say: t('剩下的时间不够上课了。第一课要早点开始。', 'There is not enough time left for the lessons. The first one has to start earlier.') }],
      core: [{ who: 'crew', mood: 'grave', say: t('教室没了。上课的时候，门口也要有人。', 'There is no classroom left. Somebody has to mind the door during lessons.') }],
      any: [{ who: 'xiaohui', mood: 'grave', say: t('抢拍了，全体重来。', 'You came in early. All of you, from the top.') }],
    },
    won: [
      { stars: 3, lines: [{ who: 'xiaohui', mood: 'glad', say: t('唱完了！一整节，谁也没抢拍！', 'They did it! A whole verse, and nobody came in early!') }, { who: 'crew', mood: 'warm', say: t('门缝那边，好像有谁跟着哼了一下。', 'I thought I heard somebody hum along, behind the gate.') }] },
      { lines: [{ who: 'crew', mood: 'warm', say: t('一整节，自己唱完了。', 'A whole verse, all by themselves.') }, { who: 'xiaohui', mood: 'amused', say: t('我只提醒了七次。', 'I only had to remind them seven times.') }] },
    ],
    missed: {
      cloud: [{ who: 'xiaohui', mood: 'calm', say: t('毒雾没见着？得有人倒在刺虫的毒里，雾才散得开。', 'Never saw the cloud? It opens only where somebody falls to the venom of a stinger.') }],
      charge: [{ who: 'xiaohui', mood: 'calm', say: t('犀角虫得先跑起来，那一下才响。给它们留条路。', 'A rhino needs a run-up, or there is no big finish. Leave them some room.') }],
    },
    page: { item: t('一罐润嗓子的花蜜，标签上写着：夜班用', 'A jar of nectar for sore throats. The label says: for the night shift'), note: t('罐子就放在门边，盖子还是温的。我们窝里没有这种罐子。是谁知道我们今晚要唱歌？', 'The jar was standing by the gate, and its lid was still warm. Nobody in our nest has a jar like that. Who knew we were going to sing tonight?') } },
]
