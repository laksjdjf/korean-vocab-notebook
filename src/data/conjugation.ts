import type { Ending, Verb, VerbClass } from '../utils/conjugate'

/** 活用ドリルで出す語尾。教科書で扱っている形に合わせている。 */
export const ENDINGS: Ending[] = [
  // 語幹にそのまま付く型
  { id: 'go', label: '〜고', gloss: '〜して・〜くて', group: 'plain', kind: { type: 'plain', tail: '고' } },
  { id: 'jiman', label: '〜지만', gloss: '〜けれど', group: 'plain', kind: { type: 'plain', tail: '지만' } },
  { id: 'neyo', label: '〜네요', gloss: '〜ですね', group: 'plain', kind: { type: 'plain', tail: '네요' } },
  { id: 'ji-anayo', label: '〜지 않아요', gloss: '〜しません・〜くありません', group: 'plain', kind: { type: 'plain', tail: '지 않아요' } },
  { id: 'go-sipeoyo', label: '〜고 싶어요', gloss: '〜したいです', group: 'plain', kind: { type: 'plain', tail: '고 싶어요' }, verbOnly: true },
  { id: 'gesseumnida', label: '〜겠습니다', gloss: '〜します（意志）', group: 'plain', kind: { type: 'plain', tail: '겠습니다' }, verbOnly: true },
  { id: 'neun', label: '〜는（連体形）', gloss: '〜する…', group: 'plain', kind: { type: 'plain', tail: '는' }, verbOnly: true },
  { id: 'hamnida', label: '〜ㅂ니다/습니다', gloss: '〜します・〜です', group: 'plain', kind: { type: 'hamnida' } },
  // (으) が入る型
  { id: 'myeon', label: '〜(으)면', gloss: '〜たら・〜なら', group: 'eu', kind: { type: 'eu', tail: '면' } },
  { id: 'reo', label: '〜(으)러', gloss: '〜しに', group: 'eu', kind: { type: 'eu', tail: '러' }, verbOnly: true },
  { id: 'seyo', label: '〜(으)세요', gloss: '〜してください・〜なさいます', group: 'eu', kind: { type: 'eu-s', tail: '세요' }, verbOnly: true },
  { id: 'l-geyo', label: '〜(으)ㄹ게요', gloss: '〜しますね', group: 'eu', kind: { type: 'eu-l', tail: '게요' }, verbOnly: true },
  { id: 'l-kkayo', label: '〜(으)ㄹ까요?', gloss: '〜しましょうか', group: 'eu', kind: { type: 'eu-l', tail: '까요?' }, verbOnly: true },
  { id: 'l-su-isseoyo', label: '〜(으)ㄹ 수 있어요', gloss: '〜できます', group: 'eu', kind: { type: 'eu-l', tail: ' 수 있어요' }, verbOnly: true },
  // 아/어 が入る型
  { id: 'ayo', label: '〜아/어요', gloss: '〜します・〜です', group: 'a', kind: { type: 'a', tail: '요' } },
  { id: 'asseoyo', label: '〜았/었어요', gloss: '〜しました・〜でした', group: 'a', kind: { type: 'past', tail: '어요' } },
  { id: 'aseo', label: '〜아/어서', gloss: '〜して・〜ので', group: 'a', kind: { type: 'a', tail: '서' } },
  { id: 'ado-dwaeyo', label: '〜아/어도 돼요', gloss: '〜してもいいです', group: 'a', kind: { type: 'a', tail: '도 돼요' }, verbOnly: true },
  { id: 'aya-haeyo', label: '〜아/어야 해요', gloss: '〜しなければなりません', group: 'a', kind: { type: 'a', tail: '야 해요' }, verbOnly: true },
  { id: 'a-juseyo', label: '〜아/어 주세요', gloss: '〜してください（依頼）', group: 'a', kind: { type: 'a', tail: ' 주세요' }, verbOnly: true },
  { id: 'a-boseyo', label: '〜아/어 보세요', gloss: '〜してみてください', group: 'a', kind: { type: 'a', tail: ' 보세요' }, verbOnly: true },
]

export const ENDING_GROUPS: { value: Ending['group']; label: string }[] = [
  { value: 'plain', label: 'そのまま付く型' },
  { value: 'eu', label: '(으) が入る型' },
  { value: 'a', label: '아/어 が入る型' },
]

export const CLASS_LABEL: Record<VerbClass, string> = {
  regular: '規則',
  hada: '하다',
  eu: '으変則',
  b: 'ㅂ変則',
  'b-wa': 'ㅂ変則',
  l: 'ㄹ語幹',
}

type Extra = Pick<Verb, 'skip' | 'fixed'>
const v = (dict: string, meaning: string, cls: VerbClass = 'regular', extra: Extra = {}): Verb => ({
  dict,
  meaning,
  cls,
  pos: 'verb',
  ...extra,
})
const a = (dict: string, meaning: string, cls: VerbClass = 'regular'): Verb => ({ dict, meaning, cls, pos: 'adj' })

/**
 * 活用ドリルで出す用言。変則かどうかは綴りから判別できないので1語ずつ指定している。
 * ㄷ・르・ㅅ・ㅎ変則の用言（듣다・모르다・낫다・그렇다 など）は入れないこと。
 */
export const VERBS: Verb[] = [
  // 規則・動詞
  v('먹다', '食べる'), v('가다', '行く', 'regular', { skip: ['reo'] }), v('오다', '来る', 'regular', { skip: ['reo'] }), v('보다', '見る'), v('마시다', '飲む'),
  v('읽다', '読む'), v('앉다', '座る'), v('받다', 'もらう'), v('배우다', '習う'), v('주다', 'あげる・くれる'),
  v('기다리다', '待つ'), v('만나다', '会う'), v('사다', '買う'), v('자다', '寝る'), v('입다', '着る'),
  v('찾다', '探す', 'regular', { fixed: { 'a-boseyo': '찾아보세요' } }), v('닫다', '閉める'), v('웃다', '笑う'), v('보내다', '送る'), v('서다', '立つ'),
  v('쉬다', '休む'), v('타다', '乗る'), v('씻다', '洗う'), v('찍다', '撮る'), v('가르치다', '教える'),
  v('일어나다', '起きる'),
  // 規則・形容詞
  a('좋다', '良い'), a('작다', '小さい'), a('많다', '多い'), a('싸다', '安い'), a('비싸다', '（値段が）高い'),
  a('맛있다', 'おいしい'), a('재미있다', '面白い'), a('짧다', '短い'), a('넓다', '広い'), a('좁다', '狭い'),
  a('괜찮다', '大丈夫だ'),
  // 하다
  v('공부하다', '勉強する', 'hada'), v('일하다', '働く', 'hada'), v('운동하다', '運動する', 'hada'),
  v('요리하다', '料理する', 'hada'), v('전화하다', '電話する', 'hada'), v('좋아하다', '好む', 'hada', { skip: ['reo', 'gesseumnida', 'l-geyo'] }),
  a('깨끗하다', '清潔だ', 'hada'), a('조용하다', '静かだ', 'hada'), a('피곤하다', '疲れている', 'hada'),
  a('따뜻하다', '暖かい', 'hada'),
  // 으変則
  v('쓰다', '書く', 'eu'), v('끄다', '消す', 'eu'),
  a('바쁘다', '忙しい', 'eu'), a('예쁘다', 'きれいだ', 'eu'), a('크다', '大きい', 'eu'), a('아프다', '痛い', 'eu'),
  a('나쁘다', '悪い', 'eu'), a('기쁘다', 'うれしい', 'eu'), a('슬프다', '悲しい', 'eu'), a('배고프다', 'お腹がすいた', 'eu'),
  // ㅂ変則
  a('덥다', '暑い', 'b'), a('춥다', '寒い', 'b'), a('맵다', '辛い', 'b'), a('어렵다', '難しい', 'b'),
  a('쉽다', '易しい', 'b'), a('가깝다', '近い', 'b'), a('무겁다', '重い', 'b'), a('가볍다', '軽い', 'b'),
  a('아름답다', '美しい', 'b'), a('즐겁다', '楽しい', 'b'), a('고맙다', 'ありがたい', 'b'),
  v('굽다', '焼く', 'b'), v('눕다', '横になる', 'b'), v('돕다', '手伝う', 'b-wa', { fixed: { 'a-juseyo': '도와주세요' } }),
  // ㄹ語幹
  v('만들다', '作る', 'l'), v('살다', '住む', 'l'), v('놀다', '遊ぶ', 'l'), v('알다', '知る', 'l', { skip: ['reo', 'ji-anayo', 'l-geyo', 'a-juseyo', 'a-boseyo'] }),
  v('열다', '開ける', 'l'), v('팔다', '売る', 'l'), v('울다', '泣く', 'l'),
  a('길다', '長い', 'l'), a('멀다', '遠い', 'l'), a('달다', '甘い', 'l'),
]
