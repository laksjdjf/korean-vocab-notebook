<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { Word } from '../types'
import { useWords } from '../composables/useWords'
import { useSrs } from '../composables/useSrs'
import { useResults } from '../composables/useResults'
import { useSpeech } from '../composables/useSpeech'
import { KEY_ROWS, isTypeable, toUnits } from '../utils/hangul'
import type { Stroke, Unit } from '../utils/hangul'
import { ENDINGS, ENDING_GROUPS, CLASS_LABEL, VERBS } from '../data/conjugation'
import { canCombine, conjugate } from '../utils/conjugate'
import { shuffle } from '../utils/shuffle'
import { loadJSON, saveJSON } from '../utils/storage'

type Mode = 'copy' | 'recall' | 'conjugate'
type KeyboardView = 'guide' | 'layout' | 'hidden'
type TypingSettings = {
  mode: Mode
  /** 画面キーボード：次のキーを光らせる／配列だけ見せる／出さない */
  keyboard: KeyboardView
  /** 'all' | 'due' | カテゴリ名 */
  scope: string
  count: 10 | 20 | 30
  /** 活用ドリルの語尾：'all' | 型（plain・eu・a）| 語尾の id */
  ending: string
  /** 活用ドリルの用言：'all' | 'regular'（規則・하다）| 'irregular'（変則・ㄹ語幹） */
  verbs: 'all' | 'regular' | 'irregular'
}
type Item = {
  key: string
  /** 打つ韓国語 */
  target: string
  meaning: string
  /** 活用ドリルの問題文（例: 덥다 ＋ 〜아/어요） */
  prompt?: string
  /** 打ち終えたあとに見せる解説 */
  explain?: string
  /** 単語帳の単語（復習記録に使う）。活用ドリルでは無い */
  word?: Word
  units: Unit[]
  /** 全ユニットの打鍵を1列に並べたもの。unit はそのキーが属するユニットの番号 */
  strokes: (Stroke & { unit: number })[]
}
type Outcome = { key: string; target: string; label: string; misses: number; hintUsed: boolean; correct: boolean }

const SETTINGS_KEY = 'typing:settings'
const KEYBOARD_VIEWS: { value: KeyboardView; label: string; note: string }[] = [
  { value: 'guide', label: '案内あり', note: '次に押すキーが光ります。思い出しモードでは、ヒントを使った文字だけ光ります。' },
  { value: 'layout', label: '配列だけ', note: 'キーボードは表示しますが、次のキーは光りません。' },
  { value: 'hidden', label: '非表示', note: 'キーボードを表示しません。配列を覚えた後の仕上げ用です。' },
]
/** 思い出しモードで「正解」とみなす打ち間違いの上限 */
const RECALL_MISS_LIMIT = 2
const MODE_NOTES: Record<Mode, string> = {
  copy: '韓国語のお手本を見ながら打ちます。打つこと自体の練習で、復習の記録には入りません。',
  recall: `日本語の意味だけが表示されます。ヒントなし・打ち間違い${RECALL_MISS_LIMIT}回以内で正解として、復習と統計に記録します。`,
  conjugate: '「덥다 ＋ 〜아/어요」のように辞書形と語尾が出るので、活用させた形（더워요）を打ちます。打ち終えると、形が変わった理由が出ます。',
}
const NEXT_DELAY_MS = 700

const { words, categories } = useWords()
const { dueWords, review } = useSrs()
const { record } = useResults()
const { speak } = useSpeech()

const settings = ref<TypingSettings>({
  ...{ mode: 'copy', keyboard: 'guide', scope: 'all', count: 10, ending: 'all', verbs: 'all' },
  ...loadJSON<Partial<TypingSettings>>(SETTINGS_KEY, {}),
} as TypingSettings)
watch(settings, (v) => saveJSON(SETTINGS_KEY, v), { deep: true })

const typeable = computed(() => words.value.filter((w) => isTypeable(w.word)))
const pool = computed<Word[]>(() => {
  const s = settings.value.scope
  if (s === 'all') return typeable.value
  if (s === 'due') return dueWords(typeable.value)
  return typeable.value.filter((w) => w.category === s)
})

/** 活用ドリルの出題候補（用言 × 語尾） */
const drillPairs = computed(() => {
  const { ending, verbs } = settings.value
  const endings = ENDINGS.filter((e) => ending === 'all' || e.group === ending || e.id === ending)
  const list = VERBS.filter((v) => {
    const regular = v.cls === 'regular' || v.cls === 'hada'
    return verbs === 'all' || (verbs === 'regular') === regular
  })
  return list.flatMap((verb) => endings.filter((e) => canCombine(verb, e)).map((e) => ({ verb, ending: e })))
})
const poolSize = computed(() => (settings.value.mode === 'conjugate' ? drillPairs.value.length : pool.value.length))

function makeItem(base: Omit<Item, 'units' | 'strokes'>): Item {
  const units = toUnits(base.target)
  return { ...base, units, strokes: units.flatMap((u, unit) => u.strokes.map((s) => ({ ...s, unit }))) }
}

function buildQueue(): Item[] {
  const n = settings.value.count
  if (settings.value.mode !== 'conjugate') {
    return shuffle(pool.value)
      .slice(0, n)
      .map((word) => makeItem({ key: word.id, target: word.word, meaning: word.meaning, word }))
  }
  return shuffle(drillPairs.value)
    .slice(0, n)
    .map(({ verb, ending }) => {
      const c = conjugate(verb, ending)
      return makeItem({
        key: verb.dict + '|' + ending.id,
        target: c.form,
        meaning: `${verb.meaning} ＋ ${ending.gloss}`,
        prompt: `${verb.dict} ＋ ${ending.label}`,
        explain: `${CLASS_LABEL[verb.cls]}：${c.notes.length ? c.notes.join('／') : '語幹にそのまま付ける'}`,
      })
    })
}

// ---- 進行状態 ----
const phase = ref<'setup' | 'play' | 'result'>('setup')
const queue = ref<Item[]>([])
const index = ref(0)
const pos = ref(0)
const misses = ref(0)
const hintUsed = ref(false)
const revealed = ref<Set<number>>(new Set())
const locked = ref(false)
const shake = ref(false)
const outcomes = ref<Outcome[]>([])

// ---- 集計 ----
const totalStrokes = ref(0)
const totalMisses = ref(0)
const activeMs = ref(0)
const missByJamo = ref<Record<string, number>>({})
let itemStartedAt = 0
let nextTimer: ReturnType<typeof setTimeout> | undefined

const item = computed(() => queue.value[index.value])
const expected = computed(() => (locked.value ? undefined : item.value?.strokes[pos.value]))
const isRecall = computed(() => settings.value.mode === 'recall')
const isDrill = computed(() => settings.value.mode === 'conjugate')
/** 答えを隠して打たせるモードか（思い出し・活用ドリル） */
const isHidden = computed(() => settings.value.mode !== 'copy')

/** 画面キーボードで次のキーを光らせるか。思い出しモードではヒントを使った文字だけ。 */
const guide = computed(() => {
  const e = expected.value
  if (!e || settings.value.keyboard !== 'guide') return undefined
  if (isHidden.value && !revealed.value.has(e.unit)) return undefined
  return e
})

type Cell = { text: string; state: 'done' | 'current' | 'pending' | 'skip' }

/** お手本の行。打っている途中の文字も、完成形のまま見せる（思い出しモードでは隠す）。 */
const cells = computed<Cell[]>(() => {
  const it = item.value
  if (!it) return []
  const currentUnit = expected.value?.unit
  let consumed = 0
  return it.units.map((u, i) => {
    const n = u.strokes.length
    const typed = Math.max(0, Math.min(n, pos.value - consumed))
    consumed += n
    if (n === 0) return { text: u.ch, state: 'skip' }
    if (typed === n) return { text: u.ch, state: 'done' }
    const visible = u.ch === ' ' || !isHidden.value || revealed.value.has(i)
    return { text: visible ? u.ch : '＿', state: i === currentUnit ? 'current' : 'pending' }
  })
})

/** 入力中の行。実際に打った分だけを、組み上がった形で見せる。 */
const typedText = computed(() => {
  const it = item.value
  if (!it) return ''
  let consumed = 0
  let out = ''
  for (const u of it.units) {
    const n = u.strokes.length
    const typed = Math.max(0, Math.min(n, pos.value - consumed))
    if (n === 0) {
      if (pos.value >= consumed && pos.value > 0) out += u.ch
    } else if (typed === n) out += u.ch
    else if (typed > 0) out += u.stages[typed - 1]
    consumed += n
  }
  return out
})

function start() {
  queue.value = buildQueue()
  if (queue.value.length === 0) return
  outcomes.value = []
  totalStrokes.value = 0
  totalMisses.value = 0
  activeMs.value = 0
  missByJamo.value = {}
  index.value = 0
  beginItem()
  phase.value = 'play'
}

function beginItem() {
  pos.value = 0
  misses.value = 0
  hintUsed.value = false
  revealed.value = new Set()
  locked.value = false
  itemStartedAt = 0
  // お手本モードは単語が出た時点で読み上げる。答えを隠すモードは、音で分かってしまうので打ち終えてから。
  if (!isHidden.value && item.value) speak(item.value.target)
}

function finishItem() {
  const it = item.value
  if (!it) return
  locked.value = true
  if (itemStartedAt) activeMs.value += performance.now() - itemStartedAt
  const correct = !hintUsed.value && misses.value <= RECALL_MISS_LIMIT
  outcomes.value.push({
    key: it.key,
    target: it.target,
    label: it.prompt ? `${it.prompt}（${it.meaning}）` : it.meaning,
    misses: misses.value,
    hintUsed: hintUsed.value,
    correct,
  })
  // 復習記録に入れるのは、単語帳の単語を思い出して打ったときだけ
  if (isRecall.value && it.word) {
    const at = Date.now()
    record({ wordId: it.word.id, correct, direction: 'ja-ko', at })
    review(it.word.id, correct, at)
  }
  if (isHidden.value) speak(it.target)
  nextTimer = setTimeout(() => {
    if (index.value + 1 < queue.value.length) {
      index.value++
      beginItem()
    } else {
      phase.value = 'result'
    }
  }, NEXT_DELAY_MS)
}

function hint() {
  const e = expected.value
  if (!e) return
  hintUsed.value = true
  revealed.value = new Set(revealed.value).add(e.unit)
}

function quit() {
  clearTimeout(nextTimer)
  phase.value = outcomes.value.length ? 'result' : 'setup'
}

function onKeydown(ev: KeyboardEvent) {
  if (phase.value !== 'play') return
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return
  if (ev.code === 'Escape') return quit()
  if (ev.code === 'Tab') {
    ev.preventDefault()
    if (isHidden.value) hint()
    return
  }
  const isTypingKey = /^Key[A-Z]$/.test(ev.code) || ev.code === 'Space'
  if (!isTypingKey) return
  ev.preventDefault()
  const e = expected.value
  if (!e || ev.repeat) return
  if (!itemStartedAt) itemStartedAt = performance.now()

  if (ev.code === e.code && ev.shiftKey === e.shift) {
    pos.value++
    totalStrokes.value++
    if (pos.value >= item.value!.strokes.length) finishItem()
  } else {
    misses.value++
    totalMisses.value++
    missByJamo.value = { ...missByJamo.value, [e.jamo]: (missByJamo.value[e.jamo] ?? 0) + 1 }
    shake.value = false
    requestAnimationFrame(() => (shake.value = true))
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  clearTimeout(nextTimer)
})

// ---- 結果 ----
const kpm = computed(() => (activeMs.value > 0 ? Math.round((totalStrokes.value / activeMs.value) * 60000) : 0))
const accuracy = computed(() => {
  const all = totalStrokes.value + totalMisses.value
  return all ? Math.round((totalStrokes.value / all) * 100) : 0
})
const correctCount = computed(() => outcomes.value.filter((o) => o.correct).length)
const weakKeys = computed(() =>
  Object.entries(missByJamo.value)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5),
)
</script>

<template>
  <section class="ty">
    <!-- 設定 -->
    <div v-if="phase === 'setup'" class="card ty-setup">
      <h2 style="margin-top:0">タイピング練習</h2>
      <p class="example" style="font-size:13px">
        英字キーボードのまま打てます（韓国語キーボードの設定は不要）。キーは韓国標準の2ボル式配列です。
      </p>

      <div class="ty-field">
        <label>モード</label>
        <div class="ty-options">
          <button class="chip" :class="{ active: settings.mode === 'copy' }" @click="settings.mode = 'copy'">
            お手本を見て打つ
          </button>
          <button class="chip" :class="{ active: settings.mode === 'recall' }" @click="settings.mode = 'recall'">
            意味から思い出して打つ
          </button>
          <button class="chip" :class="{ active: settings.mode === 'conjugate' }" @click="settings.mode = 'conjugate'">
            活用ドリル
          </button>
        </div>
        <p class="example">{{ MODE_NOTES[settings.mode] }}</p>
      </div>

      <div class="ty-field">
        <label>キーボード</label>
        <div class="ty-options">
          <button
            v-for="k in KEYBOARD_VIEWS"
            :key="k.value"
            class="chip"
            :class="{ active: settings.keyboard === k.value }"
            @click="settings.keyboard = k.value"
          >{{ k.label }}</button>
        </div>
        <p class="example">{{ KEYBOARD_VIEWS.find((k) => k.value === settings.keyboard)?.note }}</p>
      </div>

      <div v-if="!isDrill" class="ty-field">
        <label for="ty-scope">出題範囲</label>
        <select id="ty-scope" v-model="settings.scope" class="search" style="flex:none">
          <option value="all">すべて</option>
          <option value="due">今日の復習</option>
          <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
        </select>
        <span class="example">{{ poolSize }} 語</span>
      </div>

      <template v-else>
        <div class="ty-field">
          <label for="ty-ending">語尾</label>
          <select id="ty-ending" v-model="settings.ending" class="search" style="flex:none">
            <option value="all">すべて</option>
            <optgroup label="型でまとめて">
              <option v-for="g in ENDING_GROUPS" :key="g.value" :value="g.value">{{ g.label }}</option>
            </optgroup>
            <optgroup v-for="g in ENDING_GROUPS" :key="'each-' + g.value" :label="g.label">
              <option v-for="e in ENDINGS.filter((x) => x.group === g.value)" :key="e.id" :value="e.id">
                {{ e.label }}（{{ e.gloss }}）
              </option>
            </optgroup>
          </select>
        </div>
        <div class="ty-field">
          <label>用言</label>
          <div class="ty-options">
            <button class="chip" :class="{ active: settings.verbs === 'all' }" @click="settings.verbs = 'all'">すべて</button>
            <button class="chip" :class="{ active: settings.verbs === 'irregular' }" @click="settings.verbs = 'irregular'">
              変則・ㄹ語幹だけ
            </button>
            <button class="chip" :class="{ active: settings.verbs === 'regular' }" @click="settings.verbs = 'regular'">
              規則・하다だけ
            </button>
          </div>
          <span class="example">{{ poolSize }} 通り</span>
        </div>
      </template>

      <div class="ty-field">
        <label>問題数</label>
        <div class="ty-options">
          <button
            v-for="n in [10, 20, 30] as const"
            :key="n"
            class="chip"
            :class="{ active: settings.count === n }"
            @click="settings.count = n"
          >{{ n }}問</button>
        </div>
      </div>

      <button class="btn" :disabled="poolSize === 0" @click="start">
        {{ poolSize === 0 ? '出題できる問題がありません' : 'スタート' }}
      </button>
      <p class="example ty-touch-note">※ 物理キーボードが必要です。</p>
    </div>

    <!-- 練習 -->
    <div v-else-if="phase === 'play' && item" class="ty-play">
      <div class="ty-top">
        <span class="ty-count">{{ index + 1 }} / {{ queue.length }}</span>
        <span class="example">ミス {{ misses }}<template v-if="hintUsed">・ヒント使用</template></span>
        <button class="btn ghost sm" @click="quit">やめる（Esc）</button>
      </div>

      <div class="card ty-stage" :class="{ shake, done: locked }" @animationend="shake = false">
        <div v-if="item.prompt" class="ty-prompt">{{ item.prompt }}</div>
        <div class="ty-meaning">{{ item.meaning }}</div>
        <div class="ty-word">
          <span v-for="(c, i) in cells" :key="i" class="ty-cell" :class="c.state">{{ c.text }}</span>
        </div>
        <div class="ty-typed" aria-live="polite">
          <span class="ty-typed-text">{{ typedText }}</span><span v-if="!locked" class="ty-caret"></span>
        </div>
        <div class="ty-sub">
          <template v-if="locked && item.explain">{{ item.explain }}</template>
          <template v-else-if="locked && item.word?.example">
            {{ item.word.example }}<span v-if="item.word.exampleTranslation">（{{ item.word.exampleTranslation }}）</span>
          </template>
          <button v-else-if="isHidden && !locked" class="btn ghost sm" @click="hint">ヒント：次の1文字を見る（Tab）</button>
        </div>
      </div>

      <div v-if="settings.keyboard !== 'hidden'" class="ty-keyboard" aria-hidden="true">
        <div v-for="(row, r) in KEY_ROWS" :key="r" class="ty-row" :class="'r' + r">
          <div
            v-for="[key, plain, shifted] in row"
            :key="key"
            class="ty-key"
            :class="{ next: guide?.code === 'Key' + key }"
          >
            <span class="ty-key-shift" :class="{ on: guide?.code === 'Key' + key && guide.shift }">{{ shifted }}</span>
            <span class="ty-key-jamo" :class="{ on: guide?.code === 'Key' + key && !guide.shift }">{{ plain }}</span>
            <span class="ty-key-latin">{{ key }}</span>
          </div>
        </div>
        <div class="ty-row r3">
          <div class="ty-key wide" :class="{ next: guide?.shift }">Shift</div>
          <div class="ty-key space" :class="{ next: guide?.code === 'Space' }">スペース</div>
          <div class="ty-key wide" :class="{ next: guide?.shift }">Shift</div>
        </div>
      </div>
    </div>

    <!-- 結果 -->
    <div v-else-if="phase === 'result'" class="ty-result">
      <div class="stat-grid">
        <div class="card stat-tile">
          <div class="stat-num">{{ kpm }}<span class="stat-unit">打/分</span></div>
          <div class="stat-label">⌨️ 速さ</div>
        </div>
        <div class="card stat-tile">
          <div class="stat-num">{{ accuracy }}<span class="stat-unit">%</span></div>
          <div class="stat-label">🎯 正確さ</div>
        </div>
        <div class="card stat-tile">
          <div class="stat-num">{{ totalMisses }}</div>
          <div class="stat-label">❌ 打ち間違い</div>
        </div>
        <div class="card stat-tile">
          <div class="stat-num">{{ correctCount }}<span class="stat-unit">/ {{ outcomes.length }}</span></div>
          <div class="stat-label">
            {{ isDrill ? '✅ 正しく活用できた数' : isRecall ? '✅ 思い出せた単語' : `✅ ミス${RECALL_MISS_LIMIT}回以内の単語` }}
          </div>
        </div>
      </div>

      <div v-if="weakKeys.length" class="card" style="margin-top:12px">
        <h2 style="margin-top:0">苦手なキー</h2>
        <div class="ty-weak">
          <span v-for="[jamo, n] in weakKeys" :key="jamo" class="ty-weak-key">
            <span class="ko-word">{{ jamo }}</span> {{ n }}回
          </span>
        </div>
      </div>

      <div class="card" style="margin-top:12px">
        <h2 style="margin-top:0">{{ isDrill ? '解いた問題' : '打った単語' }}</h2>
        <div v-for="o in outcomes" :key="o.key" class="ty-outcome">
          <span class="ty-mark" :class="{ ok: o.correct }">{{ o.correct ? '○' : '×' }}</span>
          <span class="ko-word">{{ o.target }}</span>
          <button class="speak-btn" title="読み上げる" @click="speak(o.target)">🔊</button>
          <span class="ty-outcome-meaning">{{ o.label }}</span>
          <span class="example">ミス {{ o.misses }}<template v-if="o.hintUsed">・ヒント</template></span>
        </div>
      </div>

      <div class="ty-actions">
        <button class="btn" @click="start">もう一度</button>
        <button class="btn ghost" @click="phase = 'setup'">設定に戻る</button>
      </div>
    </div>
  </section>
</template>
