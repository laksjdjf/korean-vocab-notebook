/**
 * ハングルを 2ボル式（두벌식）キーボードの打鍵列に分解する。
 * OS の韓国語 IME に頼らず、英字キーボードのままタイピング練習をするためのもの。
 */

export type Stroke = {
  /** このキーで入る字母（表示用） */
  jamo: string
  /** KeyboardEvent.code（例: KeyR）。物理キー位置で判定するので OS の入力モードに左右されない */
  code: string
  shift: boolean
}

export type Unit = {
  /** 元の1文字 */
  ch: string
  /** 打つ必要のあるキー。空なら打たずに飛ばす文字（記号など） */
  strokes: Stroke[]
  /** strokes[i] まで打ったときに見える途中の形（例: 닭 → ㄷ, 다, 달, 닭） */
  stages: string[]
}

/** 2ボル式配列。[キー, 通常, Shift] */
export const KEY_ROWS: [string, string, string?][][] = [
  [
    ['Q', 'ㅂ', 'ㅃ'], ['W', 'ㅈ', 'ㅉ'], ['E', 'ㄷ', 'ㄸ'], ['R', 'ㄱ', 'ㄲ'], ['T', 'ㅅ', 'ㅆ'],
    ['Y', 'ㅛ'], ['U', 'ㅕ'], ['I', 'ㅑ'], ['O', 'ㅐ', 'ㅒ'], ['P', 'ㅔ', 'ㅖ'],
  ],
  [
    ['A', 'ㅁ'], ['S', 'ㄴ'], ['D', 'ㅇ'], ['F', 'ㄹ'], ['G', 'ㅎ'],
    ['H', 'ㅗ'], ['J', 'ㅓ'], ['K', 'ㅏ'], ['L', 'ㅣ'],
  ],
  [
    ['Z', 'ㅋ'], ['X', 'ㅌ'], ['C', 'ㅊ'], ['V', 'ㅍ'], ['B', 'ㅠ'], ['N', 'ㅜ'], ['M', 'ㅡ'],
  ],
]

const JAMO_STROKE = new Map<string, Stroke>()
for (const row of KEY_ROWS) {
  for (const [key, plain, shifted] of row) {
    JAMO_STROKE.set(plain, { jamo: plain, code: 'Key' + key, shift: false })
    if (shifted) JAMO_STROKE.set(shifted, { jamo: shifted, code: 'Key' + key, shift: true })
  }
}

const SPACE: Stroke = { jamo: '␣', code: 'Space', shift: false }

const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']
const JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ']
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']

/** 2打で入れる字母の内訳 */
const COMPOUND: Record<string, [string, string]> = {
  ㅘ: ['ㅗ', 'ㅏ'], ㅙ: ['ㅗ', 'ㅐ'], ㅚ: ['ㅗ', 'ㅣ'], ㅝ: ['ㅜ', 'ㅓ'], ㅞ: ['ㅜ', 'ㅔ'], ㅟ: ['ㅜ', 'ㅣ'], ㅢ: ['ㅡ', 'ㅣ'],
  ㄳ: ['ㄱ', 'ㅅ'], ㄵ: ['ㄴ', 'ㅈ'], ㄶ: ['ㄴ', 'ㅎ'], ㄺ: ['ㄹ', 'ㄱ'], ㄻ: ['ㄹ', 'ㅁ'], ㄼ: ['ㄹ', 'ㅂ'],
  ㄽ: ['ㄹ', 'ㅅ'], ㄾ: ['ㄹ', 'ㅌ'], ㄿ: ['ㄹ', 'ㅍ'], ㅀ: ['ㄹ', 'ㅎ'], ㅄ: ['ㅂ', 'ㅅ'],
}

const SYLLABLE_BASE = 0xac00
const SYLLABLE_LAST = 0xd7a3

function compose(cho: number, jung: number, jong: number): string {
  return String.fromCharCode(SYLLABLE_BASE + (cho * 21 + jung) * 28 + jong)
}

export type Syllable = { cho: string; jung: string; jong: string }

/** ハングル1音節を初声・中声・終声に分ける。音節でなければ undefined。 */
export function splitSyllable(ch: string): Syllable | undefined {
  const code = ch.charCodeAt(0)
  if (ch.length !== 1 || code < SYLLABLE_BASE || code > SYLLABLE_LAST) return undefined
  const offset = code - SYLLABLE_BASE
  return { cho: CHO[Math.floor(offset / 588)], jung: JUNG[Math.floor((offset % 588) / 28)], jong: JONG[offset % 28] }
}

/** 初声・中声・終声から1音節を組み立てる。 */
export function joinSyllable(cho: string, jung: string, jong = ''): string {
  return compose(CHO.indexOf(cho), JUNG.indexOf(jung), JONG.indexOf(jong))
}

function parts(jamo: string): string[] {
  return COMPOUND[jamo] ?? [jamo]
}

function syllableUnit(ch: string): Unit {
  const offset = ch.charCodeAt(0) - SYLLABLE_BASE
  const cho = Math.floor(offset / 588)
  const jung = Math.floor((offset % 588) / 28)
  const jong = offset % 28

  const strokes: Stroke[] = []
  const stages: string[] = []
  const push = (jamo: string, stage: string) => {
    strokes.push(JAMO_STROKE.get(jamo)!)
    stages.push(stage)
  }

  push(CHO[cho], CHO[cho])
  // 複合母音の1打目は、その母音だけの音節として見せる（과 → 고 → 과）
  const vowels = parts(JUNG[jung])
  vowels.forEach((v, i) => {
    const done = i === vowels.length - 1
    push(v, compose(cho, done ? jung : JUNG.indexOf(v), 0))
  })
  if (jong > 0) {
    const finals = parts(JONG[jong])
    finals.forEach((f, i) => {
      const done = i === finals.length - 1
      push(f, compose(cho, jung, done ? jong : JONG.indexOf(f)))
    })
  }
  return { ch, strokes, stages }
}

/** 文字列を打鍵単位に分解する。ハングル音節と空白以外は「打たずに飛ばす文字」になる。 */
export function toUnits(text: string): Unit[] {
  const units: Unit[] = []
  for (const ch of text.normalize('NFC')) {
    const code = ch.charCodeAt(0)
    if (code >= SYLLABLE_BASE && code <= SYLLABLE_LAST) units.push(syllableUnit(ch))
    else if (ch === ' ') units.push({ ch, strokes: [SPACE], stages: [' '] })
    else units.push({ ch, strokes: [], stages: [] })
  }
  return units
}

/** タイピングの出題に使えるか：ハングル音節・空白・文末の記号だけでできている */
export function isTypeable(text: string): boolean {
  const t = text.normalize('NFC').trim()
  return /[\uAC00-\uD7A3]/.test(t) && /^[\uAC00-\uD7A3 ]+[?!.]?$/.test(t)
}
