/**
 * コマキャラクターカタログ。
 * 追加時は CHARACTERS に1件足し、sprite（5×3の差分シート）と lines を用意する。
 * シートのコマ割りは charSprites.js の共通テンプレに合わせる。
 * 席数よりカタログが少ない場合のみ、末尾から再利用する。
 */
export const CHARACTERS = [
  {
    id: 'mira',
    name: 'ミラ',
    sprite: './assets/chars/mira.png',
    headFrac: 0.50,
    lines: {
      turn: 'わたしの番だよ！',
      roll: 'えいっ、出ろっ！',
      buy: 'このお店、もらうね！',
      skip: '今回はやめておくね',
      toll: 'いたた…払うよ',
      bank: '銀行さん、こんにちは！',
      event: 'なになに？',
      fork: 'こっちに行こう！',
      win: 'やったー！勝ったよ！',
      bankrupt: 'もうだめ…',
      default: 'がんばるよ！',
    },
  },
  {
    id: 'haku',
    name: 'ハク',
    sprite: './assets/chars/haku.png',
    headFrac: 0.47,
    lines: {
      turn: '…僕の番か',
      roll: '出目は、計算どおりに',
      buy: 'ここは押さえておく',
      skip: '今回は見送る',
      toll: '…払うしかないな',
      bank: '銀行。手続きを',
      event: '想定内だ',
      fork: 'こちらの経路で',
      win: '勝負はついた',
      bankrupt: '……撤退する',
      default: '問題ない',
    },
  },
  {
    id: 'shion',
    name: 'シオン',
    sprite: './assets/chars/shion.png',
    headFrac: 0.46,
    lines: {
      turn: 'さあ、参りましょう',
      roll: '運も味方につけますわ',
      buy: 'この地はいただきですわ',
      skip: '今回は見送ります',
      toll: 'あら、お支払いね',
      bank: '銀行へご挨拶を',
      event: 'ふふ、面白いですわ',
      fork: 'こちらの道へ',
      win: '勝利は優雅に',
      bankrupt: '無念ですわ…',
      default: 'ごきげんよう',
    },
  },
  {
    id: 'kai',
    name: 'カイ',
    sprite: './assets/chars/kai.png',
    headFrac: 0.45,
    lines: {
      turn: 'よし、行くぞ！',
      roll: 'でっかい目、来い！',
      buy: 'この店、俺のだ！',
      skip: '今はやめとく',
      toll: 'くっ、払う！',
      bank: '銀行に寄るぜ',
      event: 'なんだこれ！',
      fork: 'こっちだ！',
      win: 'っしゃあ！勝った！',
      bankrupt: 'くそ…負けた',
      default: '任せてくれ！',
    },
  },
  {
    id: 'ren',
    name: 'レン',
    sprite: './assets/chars/ren.png',
    headFrac: 0.52,
    lines: {
      turn: '実験開始、っと',
      roll: '確率は味方するはず',
      buy: 'この区画、記録するね',
      skip: 'データ不足。見送り',
      toll: '想定外の出費…',
      bank: '銀行で精算しよう',
      event: '興味深い結果だ',
      fork: 'こちらの経路で',
      win: '仮説どおり、勝利',
      bankrupt: '試薬が尽きた…',
      default: '観察中だよ',
    },
  },
  {
    id: 'noa',
    name: 'ノア',
    sprite: './assets/chars/noa.png',
    headFrac: 0.54,
    lines: {
      turn: 'ノアの番だよー！',
      roll: 'いい目、おいで！',
      buy: 'このお店、仕入れるね',
      skip: '今日は見送り！',
      toll: 'わぁ、払うね',
      bank: '銀行さん、こんにちは',
      event: 'なになに？',
      fork: 'こっちの道！',
      win: '大成功ー！',
      bankrupt: '商売あがったり…',
      default: 'がんばるよ！',
    },
  },
  {
    id: 'kage',
    name: 'カゲ',
    sprite: './assets/chars/kage.png',
    headFrac: 0.56,
    lines: {
      turn: '……行く',
      roll: '……出ろ',
      buy: 'ここを取る',
      skip: '見逃す',
      toll: '……払う',
      bank: '銀行だ',
      event: '……何だ',
      fork: 'こちら',
      win: '任務完了',
      bankrupt: '撤退する',
      default: '……',
    },
  },
  {
    id: 'gin',
    name: 'ギン',
    sprite: './assets/chars/gin.png',
    headFrac: 0.42,
    lines: {
      turn: '俺の番だ',
      roll: 'この一投に賭ける',
      buy: 'この地は守る',
      skip: '今は退く',
      toll: '騎士として払う',
      bank: '銀行へ向かう',
      event: '油断はしない',
      fork: 'この道を進む',
      win: '勝利だ',
      bankrupt: '剣を置く…',
      default: '構えは崩さない',
    },
  },
  {
    id: 'yoru',
    name: 'ヨル',
    sprite: './assets/chars/yoru.png',
    headFrac: 0.62,
    scale: 0.5,
    float: true,
    lines: {
      turn: '夜の番だよ',
      roll: 'ふわっと、出ろ',
      buy: 'ここ、もらうね',
      skip: '今日はやめとく',
      toll: 'ひゃっ、払うよ',
      bank: '銀行まで飛ぶね',
      event: 'なになに？',
      fork: 'こっちに飛ぶ',
      win: '夜の勝ち！',
      bankrupt: '羽が重い…',
      default: 'ふわふわ',
    },
  },
  {
    id: 'leaf',
    name: 'リーフ',
    sprite: './assets/chars/leaf.png',
    headFrac: 0.58,
    scale: 0.5,
    float: true,
    lines: {
      turn: 'リーフの番！',
      roll: 'きらっと、出ろ',
      buy: 'このお店、咲かせるね',
      skip: '今回は見送るね',
      toll: 'わぁ、払うね',
      bank: '銀行さん、こんにちは',
      event: 'なになに？',
      fork: 'こっちの道！',
      win: 'いっぱい咲いた！',
      bankrupt: 'しおれちゃった…',
      default: 'ふわり',
    },
  },
  {
    id: 'akari',
    name: 'アカリ',
    sprite: './assets/chars/akari.png',
    headFrac: 0.50,
    lines: {
      turn: 'アカリの番だよ！',
      roll: 'えいっ、出ろっ！',
      buy: 'このお店、もらうね！',
      skip: '今回はやめておくね',
      toll: 'いたっ、払うよ',
      bank: '銀行さん、こんにちは！',
      event: 'なになに？',
      fork: 'こっちに行くよ！',
      win: 'やったー！勝ったよ！',
      bankrupt: 'もうだめ…',
      default: 'がんばるよ！',
    },
  },
  {
    id: 'lira',
    name: 'リラ',
    sprite: './assets/chars/lira.png',
    headFrac: 0.48,
    lines: {
      turn: 'リラの番だよ♪',
      roll: 'いい音、出ろ♪',
      buy: 'このお店、歌にするね',
      skip: '今回は見送るね',
      toll: 'わぁ、払うね',
      bank: '銀行さん、こんにちは',
      event: 'なになに？',
      fork: 'こっちの道♪',
      win: '大成功の歌だよ！',
      bankrupt: '音が止んじゃった…',
      default: '歌ってるよ',
    },
  },
  {
    id: 'sena',
    name: 'セナ',
    sprite: './assets/chars/sena.png',
    headFrac: 0.46,
    lines: {
      turn: 'セナの番です',
      roll: '導きがありますように',
      buy: 'このお店、預かります',
      skip: '今回は見送ります',
      toll: 'お支払いします',
      bank: '銀行へ参ります',
      event: '何事でしょう',
      fork: 'こちらの道へ',
      win: '加護に感謝します',
      bankrupt: '力が尽きました…',
      default: '見守っています',
    },
  },
  {
    id: 'kuru',
    name: 'クル',
    sprite: './assets/chars/kuru.png',
    headFrac: 0.47,
    lines: {
      turn: 'クルの番だよ！',
      roll: 'からくり、回れ！',
      buy: 'このお店、組み上げるね',
      skip: '今回は見送るね',
      toll: 'わぁ、払うね',
      bank: '銀行で点検するね',
      event: 'なになに？',
      fork: 'こっちの道！',
      win: '設計どおり、勝ち！',
      bankrupt: '部品が尽きた…',
      default: '調整中だよ',
    },
  },
  {
    id: 'iwa',
    name: 'イワ',
    sprite: './assets/chars/iwa.png',
    headFrac: 0.30,
    lines: {
      turn: 'イワの番だ',
      roll: '出ろ',
      buy: 'ここを取る',
      skip: '見送る',
      toll: '払う',
      bank: '銀行だ',
      event: 'なんだ',
      fork: 'こちら',
      win: '勝った',
      bankrupt: '崩れた…',
      default: '動く',
    },
  },
];

const BY_ID = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

export function getCharacter(id) {
  return BY_ID[id] || CHARACTERS[0];
}

/** セリフ設定画面で扱う条件。label は画面用 */
export const LINE_ACTIONS = [
  { id: 'turn', label: '自分の番になったとき' },
  { id: 'roll', label: 'サイコロを振るとき' },
  { id: 'buy', label: 'お店を買うとき' },
  { id: 'skip', label: '購入を見送るとき' },
  { id: 'toll', label: '買い物料を払うとき' },
  { id: 'tollget', label: '買い物料を受け取ったとき' },
  { id: 'bank', label: '銀行に止まったとき' },
  { id: 'event', label: 'イベントが起きたとき' },
  { id: 'fork', label: '分かれ道を選ぶとき' },
  { id: 'invest', label: 'お店に増資したとき' },
  { id: 'levelup', label: 'レベルアップしたとき' },
  { id: 'stockbuy', label: '株を買ったとき' },
  { id: 'stocksell', label: '株を売ったとき' },
  { id: 'fivebuy', label: '高値でお店を奪ったとき' },
  { id: 'seize', label: 'お店を奪われたとき' },
  { id: 'monopoly', label: 'エリアを独占したとき' },
  { id: 'monobreak', label: '独占が崩れたとき' },
  { id: 'warp', label: 'ワープしたとき' },
  { id: 'mark', label: 'マークに止まったとき' },
  { id: 'scratch', label: 'スクラッチしたとき' },
  { id: 'mgwin', label: 'ミニゲームで勝ったとき' },
  { id: 'mgloss', label: 'ミニゲームで負けたとき' },
  { id: 'lucky', label: 'ラッキーになったとき' },
  { id: 'rest', label: '休みになったとき' },
  { id: 'debt', label: '資金を工面するとき' },
  { id: 'trade', label: '物件を取引するとき' },
  { id: 'ownshop', label: '自分の店に止まったとき' },
  { id: 'win', label: '勝ったとき' },
  { id: 'bankrupt', label: '破産したとき' },
  { id: 'default', label: 'そのほかのとき' },
];

/** 追加リアクションの初期セリフ。キャラ個別の文がなければこれを使う */
export const REACTION_DEFAULTS = {
  tollget: '買い物料、ありがとう！',
  invest: 'このお店、もっと強くするよ',
  levelup: 'レベルアップしたよ！',
  stockbuy: 'この株、買っておくね',
  stocksell: 'いったん株を売るね',
  fivebuy: 'このお店、いただくよ！',
  seize: 'お店を取られた…！',
  monopoly: 'このエリア、いただき！',
  monobreak: '独占が崩れちゃった…',
  warp: 'ワープするよ！',
  mark: 'マーク、ゲット！',
  scratch: 'どれが出るかな',
  mgwin: 'ミニゲーム、勝った！',
  mgloss: 'ミニゲーム、負けちゃった…',
  lucky: 'ラッキー！',
  rest: 'ちょっと休むね',
  debt: '資金を工面しないと…',
  trade: '物件の取引だね',
  ownshop: '自分のお店に帰ってきた',
};

/** @type {Record<string, Record<string, string[]>>} */
let lineOverrides = {};

export function setCharacterLineOverrides(data) {
  lineOverrides = data && typeof data === 'object' ? data : {};
}

export function defaultCharacterLines(charId, action) {
  const ch = getCharacter(charId);
  const line = ch.lines[action] || REACTION_DEFAULTS[action] || ch.lines.default || '……';
  return [String(line)];
}

export function characterLinesFor(charId, action) {
  const custom = lineOverrides?.[charId]?.[action];
  if (Array.isArray(custom)) {
    const cleaned = custom.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 8);
    if (cleaned.length) return cleaned;
  }
  return defaultCharacterLines(charId, action);
}

export function characterLine(charId, action, custom) {
  if (custom) return String(custom);
  const list = characterLinesFor(charId, action);
  if (!list.length) return '……';
  return list[Math.floor(Math.random() * list.length)];
}

const LINE_TEXT_MAX = 40;

/** 送受信・保存用にセリフ表を整える。不正な値は捨てる。 */
export function sanitizeCharLines(data) {
  const clean = {};
  if (!data || typeof data !== 'object') return clean;
  const actionIds = new Set(LINE_ACTIONS.map((a) => a.id));
  for (const ch of CHARACTERS) {
    const src = data[ch.id];
    if (!src || typeof src !== 'object') continue;
    const next = {};
    for (const act of actionIds) {
      const list = Array.isArray(src[act])
        ? src[act].map((s) => String(s || '').trim().slice(0, LINE_TEXT_MAX)).filter(Boolean).slice(0, 8)
        : [];
      if (list.length) next[act] = list;
    }
    if (Object.keys(next).length) clean[ch.id] = next;
  }
  return clean;
}

/** そのプレイヤーが持つセリフ表から、条件の候補を返す。無ければ初期セリフ。 */
export function characterLinesFromStore(store, charId, action) {
  const custom = store?.[charId]?.[action];
  if (Array.isArray(custom)) {
    const cleaned = custom.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 8);
    if (cleaned.length) return cleaned;
  }
  return defaultCharacterLines(charId, action);
}

export function characterLineFromStore(store, charId, action, custom) {
  if (custom) return String(custom);
  const list = characterLinesFromStore(store, charId, action);
  if (!list.length) return '……';
  return list[Math.floor(Math.random() * list.length)];
}

/**
 * @param {string|null|undefined} id
 * @param {number} [index=0]
 * @param {Iterable<string>} [used]
 */
export function normalizeCharacterId(id, index = 0, used = []) {
  const taken = new Set([...used].filter(Boolean).map(String));
  const raw = String(id || '');
  if (BY_ID[raw] && !taken.has(raw)) return raw;
  const free = CHARACTERS.find((c) => !taken.has(c.id));
  if (free) return free.id;
  return CHARACTERS[((Number(index) || 0) % CHARACTERS.length + CHARACTERS.length) % CHARACTERS.length].id;
}

/** ロビー／席のキャラを重複なしに正規化 */
export function normalizeLobbyCharacters(players = []) {
  const used = [];
  return players.map((p, i) => {
    const characterId = normalizeCharacterId(p?.characterId, i, used);
    used.push(characterId);
    return { ...p, characterId };
  });
}
