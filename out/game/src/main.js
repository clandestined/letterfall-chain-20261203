// Letterfall Chain — bootstrap, input and the game loop. Wires the DOM to the
// state (state.js), draws it (render.js), and stages the screenshot scenes
// (shots.js) when the page is opened with ?shot=start|play|chain|end.
// The word list loads from game/data/words.txt (a plain-text asset, so it costs
// no source bytes); when it cannot load (e.g. the page opened from file://),
// a small built-in core list keeps the game playable.
import {
  addLetterKey,
  addTile,
  clearWord,
  createGame,
  removeLast,
  removeTileFromWord,
  resetGame,
  submitWord,
  swapChainLetter,
  tick,
} from './state.js';
import { getElements, renderAll, renderEnd, showFeedback } from './render.js';
import { gameForShot, stageShot } from './shots.js';
import { sfx } from './audio.js';
import { floatPoints, flashWord } from './fx.js';

/** Core words used only when words.txt cannot load. All are lowercase. */
const FALLBACK_WORDS = [
  'able', 'act', 'age', 'ago', 'aid', 'aim', 'air', 'ale', 'all', 'and', 'ant', 'ape', 'apt', 'arc', 'are',
  'arm', 'art', 'ash', 'ask', 'ate', 'bad', 'bag', 'bar', 'bat', 'bay', 'bed', 'bee', 'beg', 'bet', 'bid',
  'big', 'bin', 'bit', 'bow', 'box', 'boy', 'bud', 'bug', 'bun', 'bus', 'but', 'buy', 'cab', 'can', 'cap',
  'car', 'cat', 'chain', 'chat', 'chip', 'clay', 'club', 'coal', 'coat', 'code', 'coin', 'cold', 'come',
  'cook', 'cool', 'cope', 'copy', 'cord', 'core', 'corn', 'cost', 'cow', 'cry', 'cup', 'cut', 'dam', 'day',
  'den', 'dew', 'die', 'dig', 'dim', 'dip', 'dog', 'dot', 'dry', 'duck', 'due', 'ear', 'eat', 'egg', 'elf',
  'elm', 'end', 'era', 'eye', 'fan', 'far', 'fat', 'fear', 'fed', 'fee', 'few', 'fig', 'fin', 'fir', 'fish',
  'fit', 'fix', 'flag', 'flat', 'flea', 'flee', 'flip', 'flow', 'fly', 'fog', 'fold', 'folk', 'food', 'fool',
  'foot', 'for', 'fox', 'free', 'frog', 'from', 'fuel', 'fun', 'fur', 'gain', 'game', 'gap', 'gas', 'gate',
  'gave', 'gem', 'get', 'gift', 'girl', 'give', 'glad', 'glass', 'glee', 'glow', 'glue', 'go', 'goal', 'goat',
  'gold', 'golf', 'gone', 'good', 'got', 'grab', 'gram', 'grand', 'grape', 'grass', 'gray', 'great', 'green',
  'grew', 'grid', 'grin', 'grip', 'grit', 'grow', 'guard', 'guess', 'guest', 'guide', 'gulf', 'gum', 'gun',
  'gut', 'guy', 'gym', 'hair', 'half', 'hall', 'ham', 'hand', 'hang', 'hard', 'harm', 'hat', 'hate', 'have',
  'hay', 'head', 'heal', 'hear', 'heart', 'heat', 'held', 'hell', 'help', 'hen', 'her', 'here', 'hero',
  'hey', 'hid', 'hide', 'high', 'hill', 'him', 'hint', 'hip', 'hire', 'his', 'hit', 'hog', 'hold', 'hole',
  'holy', 'home', 'honest', 'honey', 'hood', 'hook', 'hope', 'horn', 'horse', 'host', 'hot', 'hour', 'house',
  'how', 'hub', 'hug', 'huge', 'hum', 'hunt', 'hurt', 'hut', 'ice', 'icon', 'idea', 'idle', 'ill', 'ink',
  'inn', 'ion', 'iron', 'jam', 'jar', 'jaw', 'jay', 'jet', 'job', 'jog', 'joy', 'jug', 'jump', 'just',
  'keen', 'keep', 'key', 'kid', 'kill', 'kind', 'king', 'kiss', 'kit', 'knee', 'knew', 'knit', 'knot',
  'know', 'lab', 'lad', 'lady', 'lake', 'lamp', 'land', 'lane', 'lap', 'late', 'law', 'lay', 'lead',
  'leaf', 'lean', 'leap', 'learn', 'led', 'lee', 'left', 'leg', 'lend', 'lens', 'less', 'let', 'lid', 'lie',
  'life', 'lift', 'light', 'like', 'limb', 'lime', 'line', 'link', 'lion', 'lip', 'list', 'lit', 'live',
  'load', 'loan', 'lock', 'log', 'lone', 'long', 'look', 'lord', 'lose', 'loss', 'lost', 'lot', 'loud',
  'love', 'low', 'luck', 'lug', 'lung', 'mad', 'made', 'mail', 'main', 'make', 'male', 'mall', 'man', 'map',
  'march', 'mark', 'mart', 'mask', 'mass', 'mat', 'mate', 'math', 'may', 'meal', 'mean', 'meat', 'meet',
  'melt', 'men', 'mend', 'menu', 'mere', 'mess', 'met', 'mice', 'mid', 'might', 'mild', 'mile', 'milk',
  'mill', 'mind', 'mine', 'mint', 'miss', 'mist', 'mix', 'mode', 'mom', 'month', 'mood', 'moon', 'more',
  'morn', 'most', 'mother', 'motion', 'motor', 'mount', 'mouse', 'mouth', 'move', 'movie', 'much', 'mud',
  'mug', 'mule', 'muse', 'music', 'must', 'myth', 'nail', 'name', 'nap', 'narrow', 'nation', 'native',
  'nature', 'navy', 'near', 'neat', 'neck', 'need', 'neighbor', 'neither', 'nerve', 'nest', 'net', 'never',
  'new', 'news', 'next', 'nice', 'nick', 'night', 'nine', 'noble', 'nod', 'noise', 'none', 'noon', 'nor',
  'norm', 'north', 'nose', 'note', 'notice', 'notion', 'novel', 'now', 'nude', 'number', 'nun', 'nurse',
  'nut', 'oak', 'oar', 'oath', 'obey', 'object', 'ocean', 'odd', 'offer', 'office', 'often', 'oil', 'old',
  'once', 'one', 'only', 'onto', 'open', 'opera', 'opinion', 'oppose', 'opt', 'oral', 'orange', 'orbit',
  'order', 'organ', 'origin', 'other', 'ought', 'our', 'out', 'outer', 'output', 'oven', 'over', 'owe',
  'owl', 'own', 'ox', 'pace', 'pack', 'page', 'paid', 'pain', 'paint', 'pair', 'pal', 'pale', 'pan',
  'panel', 'panic', 'paper', 'par', 'park', 'part', 'party', 'pass', 'past', 'path', 'pat', 'pay', 'peace',
  'peak', 'pear', 'pen', 'pence', 'pencil', 'people', 'perfect', 'perform', 'perhaps', 'period', 'permit',
  'person', 'pet', 'phone', 'photo', 'phrase', 'pick', 'picture', 'piece', 'pig', 'pile', 'pilot', 'pin',
  'pink', 'pint', 'pipe', 'pit', 'pitch', 'pity', 'place', 'plain', 'plan', 'plane', 'plant', 'plate',
  'play', 'plea', 'please', 'pledge', 'plenty', 'plot', 'plug', 'plum', 'plus', 'pocket', 'poem', 'poet',
  'point', 'pole', 'police', 'policy', 'polish', 'pond', 'pool', 'poor', 'pop', 'port', 'pose', 'post',
  'pot', 'pound', 'pour', 'powder', 'power', 'praise', 'pray', 'press', 'pretty', 'price', 'pride',
  'priest', 'prime', 'print', 'prior', 'prison', 'prize', 'probable', 'problem', 'proceed', 'process',
  'produce', 'product', 'profile', 'profit', 'program', 'project', 'promise', 'prompt', 'proof', 'proper',
  'propose', 'proud', 'prove', 'public', 'pull', 'pulse', 'pump', 'pupil', 'pure', 'purpose', 'purse',
  'push', 'put', 'puzzle', 'queen', 'quest', 'quick', 'quiet', 'quit', 'quite', 'quiz', 'quote', 'race',
  'rack', 'radio', 'rail', 'rain', 'raise', 'rally', 'ran', 'random', 'range', 'rank', 'rapid', 'rare',
  'rat', 'rate', 'rather', 'raw', 'ray', 'reach', 'react', 'read', 'ready', 'real', 'realm', 'rear',
  'reason', 'rebel', 'recall', 'recent', 'reckon', 'record', 'red', 'reduce', 'refer', 'reflect', 'reform',
  'refuse', 'regard', 'region', 'regret', 'regular', 'reign', 'reject', 'relate', 'relax', 'release',
  'relief', 'rely', 'remain', 'remark', 'remedy', 'remind', 'remote', 'remove', 'rent', 'repair', 'repeat',
  'replace', 'reply', 'report', 'represent', 'require', 'rescue', 'research', 'reserve', 'reside',
  'resist', 'resolve', 'resort', 'respect', 'respond', 'rest', 'result', 'retain', 'retire', 'return',
  'reveal', 'revenue', 'review', 'reward', 'rice', 'rich', 'ride', 'right', 'rigid', 'ring', 'ripe',
  'rise', 'risk', 'river', 'road', 'roar', 'roast', 'rock', 'rod', 'role', 'roll', 'roof', 'room', 'root',
  'rope', 'rose', 'rough', 'round', 'route', 'row', 'royal', 'rub', 'rude', 'rug', 'rule', 'rumor', 'run',
  'rural', 'rush', 'rust', 'sad', 'safe', 'sail', 'saint', 'salad', 'sale', 'salt', 'same', 'sand', 'sat',
  'save', 'say', 'scale', 'scan', 'scar', 'scene', 'scent', 'school', 'science', 'scope', 'score', 'sea',
  'seal', 'search', 'season', 'seat', 'second', 'secret', 'section', 'secure', 'see', 'seed', 'seek',
  'seem', 'seen', 'seize', 'select', 'self', 'sell', 'send', 'sense', 'sent', 'series', 'serious', 'serve',
  'set', 'settle', 'seven', 'shade', 'shake', 'shall', 'shame', 'shape', 'share', 'sharp', 'sheep',
  'sheet', 'shelf', 'shell', 'shelter', 'shield', 'shift', 'shine', 'ship', 'shirt', 'shock', 'shoe',
  'shoot', 'shop', 'shore', 'short', 'shot', 'should', 'shout', 'show', 'shut', 'sick', 'side', 'sight',
  'sign', 'signal', 'silent', 'silk', 'silly', 'silver', 'similar', 'simple', 'since', 'sing', 'single',
  'sink', 'sir', 'sister', 'sit', 'site', 'six', 'size', 'skill', 'skin', 'skirt', 'sky', 'sleep',
  'slice', 'slide', 'slight', 'slim', 'slip', 'slope', 'slow', 'small', 'smart', 'smell', 'smile', 'smoke',
  'smooth', 'snake', 'snap', 'snow', 'soap', 'soccer', 'social', 'sock', 'soft', 'soil', 'solar', 'sold',
  'sole', 'solid', 'solve', 'some', 'son', 'song', 'soon', 'sore', 'sort', 'soul', 'sound', 'soup',
  'source', 'south', 'space', 'spare', 'spark', 'speak', 'special', 'speed', 'spell', 'spend', 'sphere',
  'spill', 'spin', 'spirit', 'spite', 'split', 'spoke', 'sport', 'spot', 'spray', 'spread', 'spring',
  'square', 'squeeze', 'stable', 'staff', 'stage', 'stain', 'stair', 'stake', 'stand', 'star', 'stare',
  'start', 'state', 'station', 'stay', 'steady', 'steak', 'steal', 'steam', 'steel', 'steep', 'steer',
  'stem', 'step', 'stick', 'still', 'sting', 'stir', 'stock', 'stomach', 'stone', 'stood', 'stop', 'store',
  'storm', 'story', 'stove', 'straight', 'strange', 'straw', 'stream', 'street', 'stress', 'stretch',
  'strict', 'strike', 'string', 'strip', 'stroke', 'strong', 'struggle', 'student', 'studio', 'study',
  'stuff', 'stupid', 'style', 'subject', 'submit', 'such', 'sudden', 'suffer', 'sugar', 'suggest', 'suit',
  'summer', 'sun', 'super', 'supply', 'support', 'suppose', 'sure', 'surface', 'surprise', 'surround',
  'survey', 'survive', 'suspect', 'swear', 'sweat', 'sweep', 'sweet', 'swim', 'swing', 'switch', 'symbol',
  'system', 'table', 'tackle', 'tail', 'take', 'tale', 'talk', 'tall', 'tank', 'tap', 'tape', 'target',
  'task', 'taste', 'tax', 'tea', 'teach', 'team', 'tear', 'tech', 'tell', 'temper', 'temple', 'tend',
  'ten', 'tense', 'tent', 'term', 'terrible', 'test', 'text', 'than', 'thank', 'that', 'their', 'them',
  'theme', 'then', 'there', 'these', 'they', 'thick', 'thin', 'thing', 'think', 'third', 'this',
  'thorough', 'those', 'though', 'thought', 'thousand', 'threat', 'three', 'throat', 'through', 'throw',
  'thumb', 'thus', 'ticket', 'tide', 'tie', 'tight', 'tile', 'till', 'time', 'tin', 'tiny', 'tip', 'tire',
  'title', 'toast', 'today', 'toe', 'together', 'toilet', 'told', 'tomato', 'tomorrow', 'ton', 'tone',
  'tongue', 'tonight', 'took', 'tool', 'tooth', 'top', 'topic', 'total', 'touch', 'tough', 'tour',
  'toward', 'towel', 'tower', 'town', 'toy', 'trace', 'track', 'trade', 'trail', 'train', 'trap',
  'travel', 'tray', 'treat', 'tree', 'trend', 'trial', 'tribe', 'trick', 'tried', 'trip', 'troop',
  'trouble', 'truck', 'true', 'trust', 'truth', 'try', 'tube', 'tune', 'turn', 'twice', 'twin', 'two',
  'type', 'typical', 'ugly', 'ultimate', 'unable', 'uncle', 'under', 'union', 'unit', 'unite', 'universe',
  'unless', 'until', 'upon', 'upper', 'upset', 'urban', 'urge', 'use', 'used', 'useful', 'usual',
  'vacation', 'vain', 'valid', 'valley', 'value', 'van', 'various', 'vary', 'vast', 'vegetable', 'vehicle',
  'verb', 'very', 'vessel', 'veteran', 'victim', 'victory', 'video', 'view', 'village', 'violence',
  'violent', 'virtual', 'virtue', 'virus', 'visible', 'vision', 'visit', 'visual', 'vital', 'vivid',
  'voice', 'volume', 'vote', 'wage', 'wait', 'wake', 'walk', 'wall', 'want', 'war', 'warm', 'warn', 'wash',
  'waste', 'watch', 'water', 'wave', 'way', 'weak', 'wealth', 'weapon', 'wear', 'weather', 'web', 'wed',
  'week', 'weekend', 'weigh', 'weird', 'welcome', 'well', 'west', 'wet', 'what', 'whatever', 'wheat',
  'wheel', 'when', 'where', 'whether', 'which', 'while', 'whisper', 'white', 'who', 'whole', 'whom',
  'whose', 'why', 'wide', 'wife', 'wild', 'will', 'win', 'wind', 'window', 'wine', 'wing', 'winner',
  'winter', 'wipe', 'wire', 'wise', 'wish', 'with', 'within', 'without', 'witness', 'wolf', 'woman',
  'wonder', 'wood', 'wooden', 'word', 'work', 'worker', 'world', 'worry', 'worth', 'would', 'wound',
  'wrap', 'write', 'writer', 'wrong', 'yard', 'year', 'yellow', 'yes', 'yet', 'yield', 'young', 'your',
  'youth', 'zero', 'zone', 'zoo',
];

/** Load the word list: words.txt first, the built-in core list when it fails. */
async function loadDictionary() {
  try {
    const res = await fetch('data/words.txt');
    if (!res.ok) throw new Error('words.txt not found');
    const words = new Set();
    for (const line of (await res.text()).split('\n')) {
      const w = line.trim();
      if (w) words.add(w);
    }
    if (words.size < 1000) throw new Error('word list too small');
    return words;
  } catch {
    return new Set(FALLBACK_WORDS);
  }
}

/** The word list as a set, for O(1) checks. All words are lowercase. */
const DICTIONARY = await loadDictionary();

/** Milliseconds between clock ticks (letter rain and the round timer). */
const TICK_MS = 100;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;
// In shot mode the page is a still frame: no transitions or animations, so the
// tray meter and tiles never get caught mid-flight in a screenshot.
if (shot) document.body.classList.add('shot');

const els = getElements();
let state = shot ? gameForShot(seed) : createGame(seed);
let timerId = null;
/** True once a round has started and not yet ended (for the how-to pause). */
let roundActive = false;

/** Stop the live clocks (used for staged screenshots, the end screen, and the how-to pause). */
function stopClocks() {
  if (timerId !== null) {
    window.clearInterval(timerId);
    timerId = null;
  }
}

/** Start the live clocks: rain letters in and count the round down. */
function startClocks() {
  stopClocks();
  timerId = window.setInterval(() => {
    const filledBefore = state.tray.filter((t) => t !== null).length;
    tick(state, TICK_MS / 1000);
    const filledAfter = state.tray.filter((t) => t !== null).length;
    if (filledAfter > filledBefore) sfx.drop();
    renderAll(state, els, DICTIONARY);
    if (state.over) {
      stopClocks();
      roundActive = false;
      renderEnd(state, els);
      els.endScreen.hidden = false;
    }
  }, TICK_MS);
}

/** Begin a fresh round from the how-to screen or the end screen. */
function startRound() {
  resetGame(state);
  roundActive = true;
  els.howto.hidden = true;
  els.endScreen.hidden = true;
  showFeedback(els, 'Round started — letters are raining in. Play your first word!', 'info');
  renderAll(state, els, DICTIONARY);
  startClocks();
}

/** Submit the word being built and show what happened. */
function submit() {
  if (state.over) return;
  const result = submitWord(state, DICTIONARY);
  showFeedback(els, result.message, result.ok ? 'good' : 'bad');
  if (result.ok) {
    sfx.good();
    floatPoints(`+${result.points}`, els.currentWord);
    flashWord(els.currentWord);
  } else {
    sfx.bad();
  }
  renderAll(state, els, DICTIONARY);
}

/** Wire a button by id. */
function on(id, event, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener(event, fn);
}

on('submitBtn', 'click', submit);
on('clearBtn', 'click', () => {
  clearWord(state);
  renderAll(state, els, DICTIONARY);
});
on('swapBtn', 'click', () => {
  if (state.over) return;
  const letter = swapChainLetter(state, DICTIONARY);
  if (letter) {
    sfx.swap();
    showFeedback(els, `Chain swapped to ${letter.toUpperCase()} — multiplier reset to ×1.`, 'info');
  } else {
    showFeedback(els, 'Nothing to swap to — the tray is empty.', 'bad');
  }
  renderAll(state, els, DICTIONARY);
});
// How to play mid-round pauses the clocks; Resume picks them back up.
on('howtoBtn', 'click', () => {
  if (roundActive && !state.over) {
    stopClocks();
    els.resumeBtn.hidden = false;
    els.startBtn.hidden = true;
  } else {
    els.resumeBtn.hidden = true;
    els.startBtn.hidden = false;
  }
  els.howto.hidden = false;
});
on('resumeBtn', 'click', () => {
  els.howto.hidden = true;
  startClocks();
});
on('newBtn', 'click', startRound);
on('startBtn', 'click', startRound);
on('againBtn', 'click', startRound);

// Click a tray tile: an unused tile joins the word; a used one leaves it.
els.tray.addEventListener('click', (event) => {
  const tile = event.target.closest('.tile');
  if (!tile || tile.classList.contains('empty') || state.over) return;
  sfx.unlock();
  const slot = Number(tile.dataset.slot);
  const used = tile.classList.contains('used');
  if (used) removeTileFromWord(state, slot);
  else addTile(state, slot);
  renderAll(state, els, DICTIONARY);
});

// Keyboard: type a letter to add it, Backspace to take one back,
// Enter to submit, Escape to clear the word.
window.addEventListener('keydown', (event) => {
  if (!els.howto.hidden || !els.endScreen.hidden || state.over) return;
  sfx.unlock();
  const key = event.key;
  if (/^[a-zA-Z]$/.test(key)) {
    if (addLetterKey(state, key.toUpperCase())) {
      renderAll(state, els, DICTIONARY);
      event.preventDefault();
    }
  } else if (key === 'Backspace') {
    if (removeLast(state)) renderAll(state, els, DICTIONARY);
    event.preventDefault();
  } else if (key === 'Enter') {
    submit();
    event.preventDefault();
  } else if (key === 'Escape') {
    clearWord(state);
    renderAll(state, els, DICTIONARY);
    event.preventDefault();
  }
});

// A staged screenshot (?shot=...): play the scene forward, draw it once, and
// leave the clocks stopped so the frame is stable for the screenshot.
if (shot) {
  const staged = stageShot(shot, state, DICTIONARY);
  renderAll(state, els, DICTIONARY);
  if (staged.feedback) showFeedback(els, staged.feedback, staged.kind);
  if (staged.screen === 'howto') {
    els.howto.hidden = false;
  } else if (staged.screen === 'end') {
    renderEnd(state, els);
    els.endScreen.hidden = false;
  }
} else {
  // Normal play: the how-to screen first; the round starts from its button.
  renderAll(state, els, DICTIONARY);
  els.howto.hidden = false;
}
