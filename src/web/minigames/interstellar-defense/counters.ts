// Who beats whom, measured in hundreds of whole battles by `scripts/tune-interstellar-defense.mjs counters`: how much of each
// other's strength two kinds of units take there. How good somebody is in general is taken out, the squads of a camp are equally
// good anyway. Duels in the open do not tell this: what wins those has hardly anything to do with who wins a battle. The radar,
// the generals and the unit cards all read this one table, so nobody is told anything that does not come true on the field.
import { unitIndex, UNITS } from './content'

/** Rows are the attackers, columns whom they meet, in the order of `ORDER`. `m` is nothing out of the ordinary, `n` and `o` are a little better, `r` is four times as much taken as given, and the letters before `m` are the same the other way round. */
const ORDER: readonly string[] = [
// order:begin
  'trooper', 'aegis', 'sniper', 'hammer', 'rocketeer', 'lynx', 'cannon', 'titan', 'medic', 'swift',
  'stinger', 'shellback', 'popper', 'rhino', 'mantis', 'bloater', 'digger', 'stag', 'brood', 'wasp',
  'slinger', 'slab', 'splitter', 'roller', 'ember', 'volcano', 'thorn', 'hill', 'raiser', 'comet',
  'archer', 'mirror', 'monk', 'dancer', 'discus', 'prism', 'beacon', 'kindler', 'seraph', 'sunship',
  'nailer', 'magnet', 'shade', 'saw', 'grappler', 'gravity', 'hacker', 'crane', 'stasis', 'dart',
// order:end
]
const TABLE: readonly string[] = [
// table:begin
  'mhnhrhhhgvlisgkglfsumirgrhigpumipmshjhvtmjkhpfqgps', // trooper
  'rmsrrlgilkrnhssgthkirnmrgglhgksogttkklkkrossiliihl', // aegis
  'lgmgnhssqpmghihsgstqlhnfjshrtnkgtgngtqonkgfgrjtqsr', // sniper
  'rhsmposiririomptphnfsiomornhihrijorpkshhrionlqliii', // hammer
  'hhljmsgtnvhjfjffgthvhjgkiesumvgikflutnvughfiormtor', // rocketeer
  'rnrkgmlgnosnojrnsgjftpomslnhehsrmthpgninsotkknhggh', // lynx
  'rsggsnmnperrphkrimtdrsqkrpjnqerrohrqqoeepqffmmrnpe', // cannon
  'rqgqfslmklppiqljkmesorfpmlslesrrgneslkstopkohrekes', // titan
  'snihlljomqrnnhhhhnlrsolhplmopqsnoillomqprnggplpnpq', // medic
  'dojqdkunimdouorurrqidpqqtuprrldllrdeijptdorqeekqip', // swift
  'nhmhrghjhvmhrhlhlhrvnhrhqhhgovnholrhkgvtmhmhnhpgpu', // stinger
  'qlsqplhjlkrmhrsgsilkrmmrfgmhgksnhtronlkksmssimgigl', // shellback
  'grrktkjqlehrmnmimqqeisqoghnprdhspmsnqneehrnqtlspse', // popper
  'sgqmpprirkrhlmosoinisgnnnumhiksgjoqphrkkrgoojqfhgl', // rhino
  'ogrjthonrhngmkmrmmqhqgojgrfluhngulsiqrihngllshtkti', // mantis
  'ssgftlhprersqghmhnserrpgqhknqeqsrfqplqeeqrignorlqf', // bloater
  'nfsjsgqorhngmkmrmmqhofpjhtekuhnfumriqrhhngljsjtlti', // digger
  'trgrfsmmlhrqiqmlmmglsqhtmksoehsqioesikhhsqnrjrflfi', // stag
  'goflrpfunihniligismigolkifputihothrpqniihohlunttti', // brood
  'eqitdtvghqdouqrurnqmdrssuvrstmdklsdeihqvdqtsdeiqks', // wasp
  'mhngrfhkgvlhqgihkgsvmhrhqhhhpvkfokrhihvunijhpjrgrw', // slinger
  'qlrqpjghkjrmgsshtikhrmlrgglihkrlhsrliljjrmrsjmhhik', // slab
  'hmlkskitnihmilkjjrnghnmlignstihmtjtlrniiimjntkuqtj', // splitter
  'shtmomojrirhklpspfogrhnmnsoiiirgjoqpksjishomkqigjj', // roller
  'hspkqghmjfitslsirmqeisqlmhhmrfisotphmjffitrmqislsg', // ember
  'rsghunjnnersrehrfotdrssgrmnnqepspgsnnoeerrhfntsnse', // volcano
  'qnrlglpgmjrmlmtougjhrnlkrlmghornitgngmkkrntnnohhhk', // thorn
  'srhrerlnkhsrjrnlokegrqgqmlsmflssgnftkkhisrntlsemgi', // hill
  'jsfqmuiujhkshqeieuffjrfqhirtmnismekutjihjrfpoumumh', // raiser
  'eolrdrugindovorurrqmdoqqtuknlmdpmrcgliqveorqffnnos', // comet
  'mgohsghhgvlgrglilgrvohrhqjhgqvmhplrhhgvvnhlholrjqu', // archer
  'qksqqhhhlnrlgssgtikotnmsgglggjrmhsrlilkksmsshpgigo', // mirror
  'jsfpomksknkrjpeheqfnkrfpkjqsmmjrmflrtjnnjseqnqotmt', // monk
  'mfsktfrlqhnfmkntmkrgogpkfsfluhngtmsgmrhhmgllsiunti', // dancer
  'gflhnrhunvhhgigihuhvhhfijgstowhhngmstnvvgffjnsptpq', // discus
  'rosjejignurkljqjqgjurnnjrllfesrnhsgmgnoosnrjirgjgr', // prism
  'pofofsinkqoliriniqiqqqhomlsofnrqfmfsmkllrpjnhuepgm', // beacon
  'rnigllkompsnlhhiholrrnlgpkmopqsnphllomqqsmihpmpopr', // kindler
  'dokrdqugijdouoqurrqidpqptuorqidolrdknimmdorpggkpjo', // seraph
  'folrelufjffouorurrqdepqqtuoqrddolrdknimmforqlgpood', // sunship
  'mhohsgjkhvmgrhlilgrvlhqgqhhgpulgpmsghgvtmhlhphphpv', // nailer
  'pksqrkijlkrmhsshsikiqmmrfhlhhkrmgstljmkkrmsrhlhihk', // magnet
  'ogtktftoshmglknqnlrfphpkhrflthngunthpqhhngmktgtmth', // shade
  'rgslqotksirgiknsphngrglmmtlfjirginpplrjirhomioiiii', // saw
  'jqhnkomrjulqfpglgpevjpfoillnktkrlglqrjsnjrfqmrmtmn', // grappler
  'tnpihlmhnurmnirkphlupmoiqfkgetnjiqghemssrnskhmhgho', // gravity
  'iqfnmrhujojsgtfhftfqhreqggrumlhskejsujojjrfqmrmtmn', // hacker
  'sqiqfslolisqjronnnfisrisnlrmelpqflfpjkjkrqmqfsfmfl', // crane
  'jrgqksjujqjsgsfiftfohqfpggrsmkismfjssjpkjrfqmrmtmn', // stasis
  'gnhqhrugijenunqtqqqgcoppsuoqrgekfqihmhkvdorqlklnlm', // dart
// table:end
]
const EVEN = 'm'.charCodeAt(0), size = UNITS.length, table = new Float32Array(size * size)
ORDER.forEach((a, row) => ORDER.forEach((b, column) => {
  const from = unitIndex.get(a), to = unitIndex.get(b)
  if (from !== undefined && to !== undefined) table[from * size + to] = (TABLE[row].charCodeAt(column) - EVEN) / 10
}))
/** How much better than usual a kind of unit does when it meets another one: from -1 to 1, 0 is nothing out of the ordinary. */
export const edge = (type: number, foe: number) => table[type * size + foe]
/** From here on a kind of unit is said to beat another one. */
export const BEATS = .15
export const beats = (type: number, foe: number) => table[type * size + foe] >= BEATS
/** Whom somebody beats and by whom he is beaten, the clearest ones first, among a race or among those who take part. Little ones that come out of others are left out. */
export function rivals(type: number, among?: string | ReadonlySet<number>): { good: number[]; bad: number[] } {
  const others = UNITS.flatMap((unit, k) => k !== type && !unit.minor && unit.race !== 'neutral' && (!among || (typeof among === 'string' ? unit.race === among : among.has(k))) ? [k] : [])
  return { good: others.filter(k => edge(type, k) >= BEATS).sort((a, b) => edge(type, b) - edge(type, a)), bad: others.filter(k => edge(type, k) <= -BEATS).sort((a, b) => edge(type, a) - edge(type, b)) }
}
