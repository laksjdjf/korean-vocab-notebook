/**
 * 韓国語の用言を活用させる。活用ドリルの正解を作るためのもの。
 *
 * 規則活用と、으変則・ㅂ変則・ㄹ語幹・하다 を扱う。
 * ㄷ・르・ㅅ・ㅎ変則は扱わない（その用言を渡さないこと）。
 */
import { joinSyllable, splitSyllable } from './hangul'

export type VerbClass =
  /** 規則活用 */
  | 'regular'
  /** 하다 で終わる用言 */
  | 'hada'
  /** 으変則（語幹が ㅡ で終わる） */
  | 'eu'
  /** ㅂ変則 */
  | 'b'
  /** ㅂ変則のうち 아/어 の前で 와 になるもの（돕다・곱다） */
  | 'b-wa'
  /** ㄹ語幹 */
  | 'l'

export type Verb = {
  /** 辞書形（〜다） */
  dict: string
  meaning: string
  cls: VerbClass
  pos: 'verb' | 'adj'
  /** この用言では出題しない語尾の id（不自然な組み合わせ） */
  skip?: string[]
  /** 規則どおりの形ではなく、決まった綴りを正解にする語尾（例: 도와주세요 は1語で書く） */
  fixed?: Record<string, string>
}

/** 語尾の付き方 */
export type EndingKind =
  /** 語幹にそのまま付く（ㄴ で始まる語尾の前では ㄹ語幹の ㄹ が落ちる） */
  | { type: 'plain'; tail: string }
  /** ㅂ니다／습니다 */
  | { type: 'hamnida' }
  /** パッチムがあれば 으 が入る（例: (으)면） */
  | { type: 'eu'; tail: string }
  /** (으)ㄹ で始まる（例: (으)ㄹ게요）。tail は ㄹ の後ろ */
  | { type: 'eu-l'; tail: string }
  /** (으)세요。ㄹ語幹の ㄹ が落ちる */
  | { type: 'eu-s'; tail: string }
  /** 아/어 で始まる。tail は 아/어 の後ろ */
  | { type: 'a'; tail: string }
  /** 過去 았/었。tail は ㅆ の後ろ */
  | { type: 'past'; tail: string }

export type Ending = {
  id: string
  /** 表示名（例: 〜(으)면） */
  label: string
  gloss: string
  group: 'plain' | 'eu' | 'a'
  kind: EndingKind
  /** 動詞にだけ付ける */
  verbOnly?: boolean
}

export type Conjugated = {
  form: string
  /** 変則・縮約など、形が変わった理由。規則どおりなら空 */
  notes: string[]
}

type Parts = { head: string; cho: string; jung: string; jong: string }

function lastParts(stem: string): Parts {
  const s = splitSyllable(stem.slice(-1))
  if (!s) throw new Error(`not a Hangul stem: ${stem}`)
  return { head: stem.slice(0, -1), ...s }
}

function withJong(stem: string, jong: string): string {
  const p = lastParts(stem)
  return p.head + joinSyllable(p.cho, p.jung, jong)
}

/** 母音で始まる語尾の前での語幹。ㅂ変則は ㅂ が 우 に変わる。 */
function vowelStem(stem: string, cls: VerbClass, notes: string[]): string {
  if (cls === 'b' || cls === 'b-wa') {
    notes.push('ㅂ変則：ㅂ → 우')
    return withJong(stem, '') + '우'
  }
  return stem
}

/** 아/어 が付いた形（해요体から 요 を取った形） */
function aForm(stem: string, cls: VerbClass, notes: string[]): string {
  const p = lastParts(stem)

  if (cls === 'hada') {
    notes.push('하다 → 해')
    return p.head + '해'
  }
  if (cls === 'b-wa') {
    notes.push('ㅂ変則：ㅂ → 오、오 ＋ 아 → 와（돕다・곱다 だけ）')
    return withJong(stem, '') + '와'
  }
  if (cls === 'b') {
    notes.push('ㅂ変則：ㅂ → 우、우 ＋ 어 → 워')
    return withJong(stem, '') + '워'
  }
  if (cls === 'eu') {
    // ㅡ が落ち、その前の音節の母音で 아/어 を選ぶ（前が無ければ 어）
    const prev = p.head ? splitSyllable(p.head.slice(-1)) : undefined
    const bright = prev !== undefined && (prev.jung === 'ㅏ' || prev.jung === 'ㅗ')
    notes.push(`으変則：ㅡ が落ちて ${bright ? 'ㅏ' : 'ㅓ'} が付く`)
    return p.head + joinSyllable(p.cho, bright ? 'ㅏ' : 'ㅓ')
  }

  if (p.jong) {
    return stem + (p.jung === 'ㅏ' || p.jung === 'ㅗ' || p.jung === 'ㅑ' ? '아' : '어')
  }
  // パッチムなし：母音どうしが縮まる
  const contract: Record<string, [string, string]> = {
    ㅏ: ['ㅏ', 'ㅏ ＋ 아 → ㅏ'],
    ㅓ: ['ㅓ', 'ㅓ ＋ 어 → ㅓ'],
    ㅐ: ['ㅐ', 'ㅐ ＋ 어 → ㅐ'],
    ㅔ: ['ㅔ', 'ㅔ ＋ 어 → ㅔ'],
    ㅕ: ['ㅕ', 'ㅕ ＋ 어 → ㅕ'],
    ㅗ: ['ㅘ', 'ㅗ ＋ 아 → ㅘ'],
    ㅜ: ['ㅝ', 'ㅜ ＋ 어 → ㅝ'],
    ㅣ: ['ㅕ', 'ㅣ ＋ 어 → ㅕ'],
    ㅚ: ['ㅙ', 'ㅚ ＋ 어 → ㅙ'],
  }
  const c = contract[p.jung]
  if (c) {
    notes.push(`縮約：${c[1]}`)
    return p.head + joinSyllable(p.cho, c[0])
  }
  return stem + '어'
}

export function conjugate(verb: Verb, ending: Ending): Conjugated {
  const built = build(verb, ending)
  const fixed = verb.fixed?.[ending.id]
  return fixed ? { form: fixed, notes: [...built.notes, '1語として続けて書く'] } : built
}

function build(verb: Verb, ending: Ending): Conjugated {
  const stem = verb.dict.slice(0, -1)
  const { cls } = verb
  const notes: string[] = []
  const k = ending.kind
  const isL = cls === 'l'
  const hasBatchim = lastParts(stem).jong !== ''

  switch (k.type) {
    case 'plain': {
      // ㄴ で始まる語尾の前では ㄹ語幹の ㄹ が落ちる
      if (isL && splitSyllable(k.tail[0])?.cho === 'ㄴ') {
        notes.push('ㄹ語幹：ㄴ の前で ㄹ が落ちる')
        return { form: withJong(stem, '') + k.tail, notes }
      }
      return { form: stem + k.tail, notes }
    }
    case 'hamnida': {
      if (isL) {
        notes.push('ㄹ語幹：ㅂ の前で ㄹ が落ちる')
        return { form: withJong(stem, 'ㅂ') + '니다', notes }
      }
      return { form: hasBatchim ? stem + '습니다' : withJong(stem, 'ㅂ') + '니다', notes }
    }
    case 'eu': {
      if (isL) {
        notes.push('ㄹ語幹：으 は入らない')
        return { form: stem + k.tail, notes }
      }
      const s = vowelStem(stem, cls, notes)
      const needsEu = s === stem && hasBatchim
      return { form: s + (needsEu ? '으' : '') + k.tail, notes }
    }
    case 'eu-l': {
      if (isL) {
        notes.push('ㄹ語幹：語幹の ㄹ と語尾の ㄹ が重なって1つになる')
        return { form: stem + k.tail, notes }
      }
      const s = vowelStem(stem, cls, notes)
      const needsEu = s === stem && hasBatchim
      return { form: (needsEu ? s + '을' : withJong(s, 'ㄹ')) + k.tail, notes }
    }
    case 'eu-s': {
      if (isL) {
        notes.push('ㄹ語幹：ㅅ の前で ㄹ が落ちる')
        return { form: withJong(stem, '') + k.tail, notes }
      }
      const s = vowelStem(stem, cls, notes)
      const needsEu = s === stem && hasBatchim
      return { form: s + (needsEu ? '으' : '') + k.tail, notes }
    }
    case 'a':
      return { form: aForm(stem, cls, notes) + k.tail, notes }
    case 'past':
      return { form: withJong(aForm(stem, cls, notes), 'ㅆ') + k.tail, notes }
  }
}

/** この用言にこの語尾を付けて出題してよいか */
export function canCombine(verb: Verb, ending: Ending): boolean {
  if (ending.verbOnly && verb.pos !== 'verb') return false
  // 「줘 주세요」は不自然なので出さない
  if (verb.dict === '주다' && ending.id === 'a-juseyo') return false
  return !verb.skip?.includes(ending.id)
}
