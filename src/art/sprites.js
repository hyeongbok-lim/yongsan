// 스프라이트: 픽셀 맵 데이터 → 캔버스. 각 맵의 한 글자가 한 픽셀.
import { fromMap, toCanvas, whiteOf } from '../core/pixel.js';
import { PAL, GOLD_PAL, CLAW_PAL } from './palette.js';

const GOBLIN = [
  ['....kkkk....', '..kkGGGGkk..', 'kkGgggggggkk', 'kGgrkggkrgGk', 'kggggggggggk', '.kgggkkgggk.', '..kkbbbbkk..', '.kbbBbbBbbk.', '.kgbbbbbbgk.', '..kbbkkbbk..', '..kgk..kgk..', '..kk....kk..'],
  ['....kkkk....', '..kkGGGGkk..', 'kkGgggggggkk', 'kGgrkggkrgGk', 'kggggggggggk', '.kgggkkgggk.', '..kkbbbbkk..', '.kbbBbbBbbk.', '.kgbbbbbbgk.', '..kbbkkbbk..', '.kgk....kgk.', '.kk......kk.'],
];
const RAT = [
  ['............', '......kk.kk.', '.....kMMkMMk', '..kkkkmmmmmk', '.kmmmmmmmrmk', 'kmmmmmmmmmnk', 'kmmmmmmmmmk.', '.kmmkkkmmk..', '..kk...kk...', 'nn..........'],
  ['............', '......kk.kk.', '.....kMMkMMk', '..kkkkmmmmmk', '.kmmmmmmmrmk', 'kmmmmmmmmmnk', 'kmmmmmmmmmk.', '.kmmk.kkmk..', '.kk....kk...', '.nn.........'],
];
const SHIELD = ['..kkkk..', '.kSSSSk.', 'kSsSSsSk', 'kSSyySSk', 'kSSyySSk', 'kSsSSsSk', '.kSSSSk.', '..kkkk..'];
const SACK = ['..kk..', '.kyyk.', 'kbBBbk', 'kbbbbk', '.kkkk.'];
const CLAW = ['...kkkkkkkkkk...', '..kLLLLLLLLLLk..', '.kLLRLLLRLLLRLk.', '.kRRRRRRRRRRRRk.', '.kRRrRRRrRRRrRk.', '.krrrrrrrrrrrrk.', '.kwkrrkwkrrkwk..', '.kwk.kwk..kwk...', '..kw..kw...kw...', '..k....k....k...'];
const COIN = [['.kkk.', 'kyYyk', 'kyyok', 'kyook', '.kkk.'], ['..k..', '.kyk.', '.kyk.', '.kok.', '..k..']];

// spr[이름], spr[이름+'W'](흰 번쩍임)
export const spr = {};
const add = (name, g) => { const c = toCanvas(g); spr[name] = c; spr[name + 'W'] = whiteOf(c); };

GOBLIN.forEach((f, i) => { add('gob' + i, fromMap(f, PAL)); add('gold' + i, fromMap(f, GOLD_PAL)); });
RAT.forEach((f, i) => add('rat' + i, fromMap(f, PAL)));
add('shield', fromMap(SHIELD, PAL));
add('sack', fromMap(SACK, PAL));
add('claw', fromMap(CLAW, CLAW_PAL));
add('coin', fromMap(COIN[0], PAL));
add('coin2', fromMap(COIN[1], PAL));
