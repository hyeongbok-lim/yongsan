// 스프라이트: 픽셀 맵 데이터 → 캔버스. 각 맵의 한 글자가 한 픽셀.
import { fromMap, toCanvas, whiteOf } from '../core/pixel.js';
import { PAL, GOLD_PAL, CLAW_PAL, BURROW_PAL, SACK_PAL, SHADOW_PAL, HERO_PAL, SQUIRE_PAL } from './palette.js';

const GOBLIN = [
  ['....kkkk....', '..kkGGGGkk..', 'kkGgggggggkk', 'kGgrkggkrgGk', 'kggggggggggk', '.kgggkkgggk.', '..kkbbbbkk..', '.kbbBbbBbbk.', '.kgbbbbbbgk.', '..kbbkkbbk..', '..kgk..kgk..', '..kk....kk..'],
  ['....kkkk....', '..kkGGGGkk..', 'kkGgggggggkk', 'kGgrkggkrgGk', 'kggggggggggk', '.kgggkkgggk.', '..kkbbbbkk..', '.kbbBbbBbbk.', '.kgbbbbbbgk.', '..kbbkkbbk..', '.kgk....kgk.', '.kk......kk.'],
];
// 두건 쓴 고블린(땅굴·자루·그림자 공용 몸통)
const HOODED = [
  ['...kkkkkk...', '..kBBBBBBk..', '.kBbbbbbbBk.', 'kBbGggggGbBk', 'kbgrkggkrgbk', 'kbggggggggbk', '.kgggkkgggk.', '..kkbbbbkk..', '.kgbBbbBbgk.', '..kbbbbbbk..', '..kgk..kgk..', '..kk....kk..'],
  ['...kkkkkk...', '..kBBBBBBk..', '.kBbbbbbbBk.', 'kBbGggggGbBk', 'kbgrkggkrgbk', 'kbggggggggbk', '.kgggkkgggk.', '..kkbbbbkk..', '.kgbBbbBbgk.', '..kbbbbbbk..', '.kgk....kgk.', '.kk......kk.'],
];
const RAT = [
  ['............', '......kk.kk.', '.....kMMkMMk', '..kkkkmmmmmk', '.kmmmmmmmrmk', 'kmmmmmmmmmnk', 'kmmmmmmmmmk.', '.kmmkkkmmk..', '..kk...kk...', 'nn..........'],
  ['............', '......kk.kk.', '.....kMMkMMk', '..kkkkmmmmmk', '.kmmmmmmmrmk', 'kmmmmmmmmmnk', 'kmmmmmmmmmk.', '.kmmk.kkmk..', '.kk....kk...', '.nn.........'],
];
const HERO = [
  ['.....kkk.....', '....kSSSk....', '...kSSySSk...', '...kSkkkSk...', '...kSkekSk...', '....kSSSk..k.', '..krkSySkrkSk', '.krrSSSSSrkSk', '.krsSSySSskSk', '.krrSSSSSrkSk', '.krrsSSSsrkyk', '..kkSSkSSkkk.', '...ksk.ksk...', '...kbk.kbk...', '...kk...kk...'],
  ['.....kkk.....', '....kSSSk....', '...kSSySSk...', '...kSkkkSk...', '...kSkekSk...', '....kSSSk..k.', '..krkSySkrkSk', '.krrSSSSSrkSk', '.krsSSySSskSk', '.krrSSSSSrkSk', '.krrsSSSsrkyk', '..kkSSkSSkkk.', '..ksk...ksk..', '..kbk...kbk..', '..kk.....kk..'],
];
const SHIELD = ['..kkkk..', '.kSSSSk.', 'kSsSSsSk', 'kSSyySSk', 'kSSyySSk', 'kSsSSsSk', '.kSSSSk.', '..kkkk..'];
const SACK = ['..kk..', '.kyyk.', 'kbBBbk', 'kbbbbk', '.kkkk.'];
const BIGSACK = ['...kk.....', '..kyyk....', '.kbBBbk...', 'kbBBBbbk..', 'kbbBbbbbk.', 'kbbbbbbbk.', 'kbbbbbbbk.', '.kbbbbbk..', '..kkkkk...'];
const MOUND = ['...kkkk...', '..kbBBbk..', '.kbBbbBbk.', 'kbBbbbbBbk', 'kkkkkkkkkk'];
const MOUND_PAL = { k: '#140a18', b: '#3a2a20', B: '#5a4430' };
const CLAW = ['...kkkkkkkkkk...', '..kLLLLLLLLLLk..', '.kLLRLLLRLLLRLk.', '.kRRRRRRRRRRRRk.', '.kRRrRRRrRRRrRk.', '.krrrrrrrrrrrrk.', '.kwkrrkwkrrkwk..', '.kwk.kwk..kwk...', '..kw..kw...kw...', '..k....k....k...'];
const COIN = [['.kkk.', 'kyYyk', 'kyyok', 'kyook', '.kkk.'], ['..k..', '.kyk.', '.kyk.', '.kok.', '..k..']];

// spr[이름], spr[이름+'W'](흰 번쩍임)
export const spr = {};
const add = (name, g) => { const c = toCanvas(g); spr[name] = c; spr[name + 'W'] = whiteOf(c); };

GOBLIN.forEach((f, i) => { add('gob' + i, fromMap(f, PAL)); add('gold' + i, fromMap(f, GOLD_PAL)); });
HOODED.forEach((f, i) => { add('bur' + i, fromMap(f, BURROW_PAL)); add('sac' + i, fromMap(f, SACK_PAL)); add('sha' + i, fromMap(f, SHADOW_PAL)); });
RAT.forEach((f, i) => add('rat' + i, fromMap(f, PAL)));
HERO.forEach((f, i) => { add('hero' + i, fromMap(f, HERO_PAL)); add('sq' + i, fromMap(f, SQUIRE_PAL)); });
add('shield', fromMap(SHIELD, PAL));
add('sack', fromMap(SACK, PAL));
add('bigsack', fromMap(BIGSACK, PAL));
add('mound', fromMap(MOUND, MOUND_PAL));
add('claw', fromMap(CLAW, CLAW_PAL));
add('coin', fromMap(COIN[0], PAL));
add('coin2', fromMap(COIN[1], PAL));
