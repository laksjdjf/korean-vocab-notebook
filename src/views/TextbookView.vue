<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ALL_LESSONS, PARTS, PATTERN_INDEX, findLesson } from '../data/textbook'
import type { Part } from '../data/textbook'
import { useSpeech } from '../composables/useSpeech'
import { loadJSON, saveJSON } from '../utils/storage'

const STORAGE_KEY = 'textbook:lesson'
const INDEX_ID = '__index__'

const { speak, supported: speechSupported } = useSpeech()

const saved = loadJSON<string>(STORAGE_KEY, '')
const currentId = ref<string>(
  saved === INDEX_ID || findLesson(saved) ? saved : (ALL_LESSONS[0]?.lesson.id ?? INDEX_ID),
)
const tocOpen = ref(false)
const query = ref('')

const current = computed(() => findLesson(currentId.value))
const position = computed(() => ALL_LESSONS.findIndex((r) => r.lesson.id === currentId.value))
const prev = computed(() => (position.value > 0 ? ALL_LESSONS[position.value - 1] : undefined))
const next = computed(() =>
  position.value >= 0 && position.value < ALL_LESSONS.length - 1 ? ALL_LESSONS[position.value + 1] : undefined,
)
const related = computed(() =>
  (current.value?.lesson.related ?? []).map((id) => findLesson(id)).filter((r) => r !== undefined),
)

const filteredIndex = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return PATTERN_INDEX
  return PATTERN_INDEX.filter((e) => e.pattern.toLowerCase().includes(q) || e.gloss.toLowerCase().includes(q))
})

watch(currentId, (id) => saveJSON(STORAGE_KEY, id))

function open(id: string) {
  currentId.value = id
  tocOpen.value = false
  nextTick(() => window.scrollTo({ top: 0 }))
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** `**…**` を強調に、改行を <br> にする。データは自前の静的データのみ。 */
function fmt(s: string): string {
  return escapeHtml(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>')
}

function partLabel(part: Part): string {
  return part.label ?? `第${part.no}部`
}

/** 読み上げ用に、強調記号を外し、スラッシュ・矢印を区切りに変える */
function plain(s: string): string {
  return s.replace(/\*\*/g, '').replace(/\s*[\/／→]\s*/g, ', ')
}

function speakable(s: string): boolean {
  return /[\uAC00-\uD7A3]/.test(s)
}
</script>

<template>
  <section class="tb">
    <button class="btn ghost tb-toc-toggle" @click="tocOpen = !tocOpen">
      {{ tocOpen ? '目次を閉じる' : '☰ 目次' }}
    </button>

    <aside class="tb-toc card" :class="{ open: tocOpen }">
      <button class="tb-toc-item tb-toc-index" :class="{ active: currentId === INDEX_ID }" @click="open(INDEX_ID)">
        🔎 文型索引
      </button>
      <div v-for="part in PARTS" :key="part.id" class="tb-toc-part">
        <div class="tb-toc-part-title">
          <span class="tb-part-no">{{ part.label ? part.label.slice(0, 1) : part.no }}</span>{{ part.title }}
        </div>
        <button
          v-for="lesson in part.lessons"
          :key="lesson.id"
          class="tb-toc-item"
          :class="{ active: currentId === lesson.id }"
          @click="open(lesson.id)"
        >
          {{ lesson.title }}
        </button>
        <div v-for="title in part.lessons.length ? [] : (part.planned ?? [])" :key="title" class="tb-toc-item planned">
          {{ title }}
        </div>
        <div v-if="!part.lessons.length" class="tb-toc-soon">準備中</div>
      </div>
    </aside>

    <!-- 文型索引 -->
    <article v-if="currentId === INDEX_ID" class="tb-body">
      <header class="tb-head">
        <div class="tb-crumb">付録</div>
        <h2 class="tb-title">文型索引</h2>
        <p class="tb-summary">書き終えた課の文型を가나다順に並べています。</p>
      </header>
      <input v-model="query" class="search tb-search" type="search" placeholder="文型・意味で絞り込み（例: 면、理由）" />
      <div class="card tb-index">
        <button v-for="e in filteredIndex" :key="e.lessonId + e.pattern" class="tb-index-row" @click="open(e.lessonId)">
          <span class="ko-word">{{ e.pattern }}</span>
          <span class="tb-index-gloss">{{ e.gloss }}</span>
          <span class="tb-index-part">{{ e.partLabel }}</span>
        </button>
        <div v-if="filteredIndex.length === 0" class="empty">該当する文型がありません</div>
      </div>
    </article>

    <!-- 課の本文 -->
    <article v-else-if="current" class="tb-body">
      <header class="tb-head">
        <div class="tb-crumb">{{ partLabel(current.part) }} {{ current.part.title }}・{{ current.index + 1 }} / {{ current.part.lessons.length }}</div>
        <h2 class="tb-title">
          <span class="ko-word">{{ current.lesson.title }}</span>
          <span class="tb-gloss">{{ current.lesson.gloss }}</span>
        </h2>
        <p class="tb-summary">{{ current.lesson.summary }}</p>
      </header>

      <template v-for="(b, i) in current.lesson.blocks" :key="i">
        <p v-if="b.t === 'p'" class="tb-p" v-html="fmt(b.text)"></p>

        <h3 v-else-if="b.t === 'h'" class="tb-h">{{ b.text }}</h3>

        <div v-else-if="b.t === 'rule'" class="tb-rule">
          <div v-if="b.title" class="tb-rule-title">{{ b.title }}</div>
          <div v-for="(line, j) in b.lines" :key="j" class="tb-rule-line" v-html="fmt(line)"></div>
        </div>

        <div v-else-if="b.t === 'table'" class="tb-table-wrap">
          <table class="tb-table">
            <thead>
              <tr><th v-for="(h, j) in b.head" :key="j">{{ h }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="(row, r) in b.rows" :key="r">
                <td v-for="(cell, c) in row" :key="c">
                  <button
                    v-if="speechSupported && b.speakCols?.includes(c) && speakable(cell)"
                    class="tb-say"
                    :title="`${cell} を読み上げる`"
                    @click="speak(plain(cell))"
                  >{{ cell }}</button>
                  <span v-else :class="{ 'tb-ko': b.speakCols?.includes(c) }">{{ cell }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <ul v-else-if="b.t === 'ex'" class="tb-ex">
          <li v-for="(ex, j) in b.items" :key="j">
            <div class="tb-ex-ko">
              <span v-html="fmt(ex.ko)"></span>
              <button v-if="speechSupported" class="speak-btn" title="読み上げる" @click="speak(plain(ex.ko))">🔊</button>
            </div>
            <div class="tb-ex-ja">{{ ex.ja }}</div>
            <div v-if="ex.note" class="tb-ex-note">{{ ex.note }}</div>
          </li>
        </ul>

        <div v-else-if="b.t === 'note'" class="tb-note" v-html="fmt(b.text)"></div>
      </template>

      <div v-if="related.length" class="tb-related">
        <span class="tb-related-label">関連：</span>
        <button v-for="r in related" :key="r.lesson.id" class="chip" @click="open(r.lesson.id)">{{ r.lesson.title }}</button>
      </div>

      <nav class="tb-pager">
        <button v-if="prev" class="btn ghost" @click="open(prev.lesson.id)">← {{ prev.lesson.title }}</button>
        <span v-else></span>
        <button v-if="next" class="btn ghost" @click="open(next.lesson.id)">{{ next.lesson.title }} →</button>
      </nav>
    </article>
  </section>
</template>
