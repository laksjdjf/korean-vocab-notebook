import type { Lesson, Part } from './types'
import { part1 } from './part1'
import { part2 } from './part2'
import { part3 } from './part3'
import { part4 } from './part4'
import { part5 } from './part5'
import { part6 } from './part6'
import { part7 } from './part7'
import { part8 } from './part8'
import { part9 } from './part9'
import { appendix } from './appendix'

export type { Block, Example, Lesson, Part } from './types'

/** 教科書全体の目次。lessons が空の部は「準備中」として表示される。 */
export const PARTS: Part[] = [
  part1,
  part2,
  part3,
  part4,
  part5,
  part6,
  part7,
  part8,
  part9,
  { ...appendix, label: '付録' },
]

export type LessonRef = { part: Part; lesson: Lesson; index: number }

/** 書き終えた課を目次順に並べたもの */
export const ALL_LESSONS: LessonRef[] = PARTS.flatMap((part) =>
  part.lessons.map((lesson, index) => ({ part, lesson, index })),
)

export function findLesson(id: string): LessonRef | undefined {
  return ALL_LESSONS.find((r) => r.lesson.id === id)
}

export type IndexEntry = { pattern: string; gloss: string; lessonId: string; partLabel: string }

/** 文型索引（가나다順） */
export const PATTERN_INDEX: IndexEntry[] = ALL_LESSONS.flatMap(({ part, lesson }) =>
  (lesson.patterns ?? [lesson.title]).map((pattern) => ({
    pattern,
    gloss: lesson.gloss,
    lessonId: lesson.id,
    partLabel: part.label ?? `第${part.no}部`,
  })),
).sort((a, b) => a.pattern.localeCompare(b.pattern, 'ko'))
