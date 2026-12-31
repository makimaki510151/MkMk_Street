/**
 * コマキャラクターカタログ。
 * 追加時は CHARACTERS に1件足し、sprite と lines を用意する。
 * 席数よりカタログが少ない場合のみ、末尾から再利用する。
 */
export const CHARACTERS = [
  {
    id: 'mira',
    name: 'ミラ',
    sprite: './assets/chars/mira.png',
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
];

const BY_ID = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

export function getCharacter(id) {
  return BY_ID[id] || CHARACTERS[0];
}

export function characterLine(charId, action, custom) {
  if (custom) return String(custom);
  const ch = getCharacter(charId);
  return ch.lines[action] || ch.lines.default || '……';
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
