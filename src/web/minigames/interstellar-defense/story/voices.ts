// Who speaks in the story: what they are called, and the colour their words are marked with everywhere.
import { t, type RaceId, type Text } from '../types'
import type { Line, Voice } from './types'

export const VOICES: Readonly<Record<Voice, { name: Text; /** What they do. */ post: Text; tone: string; race?: RaceId }>> = {
  cendeng: { name: t('岑灯', 'Cen Deng'), post: t('守门人', 'Gatekeeper'), tone: '#ffcf8a', race: 'human' },
  xiaohui: { name: t('小回', 'Echo'), post: t('唱歌的幼体', 'Singing larva'), tone: '#c3dd9a', race: 'swarm' },
  xianzhao: { name: t('弦照', 'Xianzhao'), post: t('来收账的人', 'Collector of an old debt'), tone: '#fff0b4', race: 'radiant' },
  lingqi: { name: t('零七', 'Zero-Seven'), post: t('巡检机', 'Inspection machine'), tone: '#f5a48e', race: 'dark' },
  shanya: { name: t('山芽', 'Sprout'), post: t('会说话的小石头', 'A stone that talks'), tone: '#d8bdf2', race: 'meteor' },
  laoshan: { name: t('老山', 'Old Mountain'), post: t('刚刚睡醒', 'Just woken up'), tone: '#b7a9d6', race: 'meteor' },
  muhou: { name: t('母后', 'The Queen'), post: t('一窝孩子的母亲', 'Mother of a whole clutch'), tone: '#aecb92', race: 'swarm' },
  recruit: { name: t('新兵', 'Recruit'), post: t('第一天上岗', 'First day on duty'), tone: '#a9d2ff', race: 'human' },
  tape: { name: t('旧录音', 'Old tape'), post: t('断断续续', 'Broken in places'), tone: '#bcc6da' },
  crew: { name: t('值班员', 'Crew'), post: t('在场的人', 'Somebody on duty'), tone: '#a9d2ff' },
  narrator: { name: t('', ''), post: t('', ''), tone: '#dfe8ff' },
}
/** Somebody without a name, by his people. */
export const CREWS: Readonly<Record<RaceId, { name: Text; post: Text; tone: string }>> = {
  human: { name: t('值班员', 'Crew'), post: t('在场的人', 'Somebody on duty'), tone: '#a9d2ff' },
  swarm: { name: t('看窝的', 'Nest sitter'), post: t('窝里的大孩子', 'One of the bigger children'), tone: '#cdd48f' },
  radiant: { name: t('灯匠', 'Lampwright'), post: t('造灯，也开船', 'Makes lamps, sails ships'), tone: '#f3dd94' },
  dark: { name: t('检修机', 'Repair unit'), post: t('在岗', 'On site'), tone: '#eba691' },
  meteor: { name: t('石头邻居', 'Stone neighbour'), post: t('住在山脚', 'Lives at the foot of the hill'), tone: '#cfb5ec' },
}
/** What a speaker is called and looks like. `home` is the people the player leads. */
export const speakerOf = ({ who, race }: Pick<Line, 'who' | 'race'>, home: RaceId = 'human'): { name: Text; post: Text; tone: string; race?: RaceId } => who === 'crew' ? { ...CREWS[race ?? home], race: race ?? home } : VOICES[who]
