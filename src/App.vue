<script setup lang="ts">
import { defineAsyncComponent, ref } from 'vue'
import ListView from './views/ListView.vue'
import QuizView from './views/QuizView.vue'
import EditView from './views/EditView.vue'
import StatsView from './views/StatsView.vue'
import TypingView from './views/TypingView.vue'

// 教科書は本文データが大きいので、タブを開いたときに読み込む
const TextbookView = defineAsyncComponent(() => import('./views/TextbookView.vue'))

type Tab = 'list' | 'quiz' | 'typing' | 'textbook' | 'stats' | 'edit'
const tab = ref<Tab>('list')
</script>

<template>
  <div class="app">
    <header class="appbar">
      <h1><span class="ko">한국어</span> 韓国語単語帳</h1>
      <nav class="tabs">
        <button :class="{ active: tab === 'list' }" @click="tab = 'list'">一覧</button>
        <button :class="{ active: tab === 'quiz' }" @click="tab = 'quiz'">クイズ</button>
        <button class="tab-keyboard-only" :class="{ active: tab === 'typing' }" @click="tab = 'typing'">タイピング</button>
        <button :class="{ active: tab === 'textbook' }" @click="tab = 'textbook'">教科書</button>
        <button :class="{ active: tab === 'stats' }" @click="tab = 'stats'">統計</button>
        <button :class="{ active: tab === 'edit' }" @click="tab = 'edit'">編集</button>
      </nav>
    </header>

    <main>
      <ListView v-if="tab === 'list'" />
      <QuizView v-else-if="tab === 'quiz'" />
      <TypingView v-else-if="tab === 'typing'" />
      <TextbookView v-else-if="tab === 'textbook'" />
      <StatsView v-else-if="tab === 'stats'" @navigate="tab = $event" />
      <EditView v-else />
    </main>
  </div>
</template>
