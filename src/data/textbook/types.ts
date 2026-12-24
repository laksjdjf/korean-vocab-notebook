/**
 * 教科書（文法ノート）のデータ型。
 * 本文中の `**…**` は強調として描画される。
 */

export type Example = {
  ko: string
  ja: string
  /** 例文に添える短い補足 */
  note?: string
}

export type Block =
  /** 地の文 */
  | { t: 'p'; text: string }
  /** 小見出し */
  | { t: 'h'; text: string }
  /** 接続ルールなどの囲み */
  | { t: 'rule'; title?: string; lines: string[] }
  /** 表。speakCols に入れた列（0始まり）はタップで読み上げる */
  | { t: 'table'; head: string[]; rows: string[][]; speakCols?: number[] }
  /** 例文 */
  | { t: 'ex'; items: Example[] }
  /** 注意・コツ */
  | { t: 'note'; text: string }

export type Lesson = {
  id: string
  /** 見出しの文型（例: 〜고） */
  title: string
  /** 日本語での意味（例: 〜して・〜くて） */
  gloss: string
  /** 一言でいうと */
  summary: string
  /** 索引に載せる文型。省略時は title */
  patterns?: string[]
  blocks: Block[]
  /** 関連する課の id */
  related?: string[]
}

export type Part = {
  id: string
  no: number
  /** 「第N部」の代わりに出す呼び名（付録など） */
  label?: string
  title: string
  /** この部で扱うこと */
  lead: string
  lessons: Lesson[]
  /** まだ書いていない課の見出し（目次に「準備中」として出す） */
  planned?: string[]
}
