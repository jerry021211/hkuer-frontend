<script setup lang="ts">
import { useRoute } from 'vue-router'
import QuestionDetail from '../components/QuestionDetail.vue'
const route = useRoute()
</script>
<template>
    <div class="question-reader">
        <RouterLink class="return-link" to="/home">← 返回问答</RouterLink>
        <QuestionDetail :key="String(route.params.id)" :id="String(route.params.id)" />
    </div>
</template>
<style scoped>
.question-reader { text-align: left; max-width: 1044px; margin-inline: auto; }
.return-link { display: inline-flex; align-items: center; min-height: 44px; margin-bottom: var(--hl-space-2); font-size: 14px; font-weight: 500; color: var(--hl-ink-2); }
</style>
