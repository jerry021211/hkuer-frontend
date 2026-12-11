<script setup lang="ts">
import { computed, ref } from 'vue'
import { HlButton, HlCard, HlChip, HlSkeleton, toast } from '@/design'
import { courses as courseApi, type Course } from '../course-api'
import { requireSession } from '../session'

const props = defineProps<{ courses: Course[]; loading: boolean }>()
const combo = ref(0)
const busy = ref(false)
const candidate = computed(() => props.courses[combo.value])
const rate = computed(() => {
    const course = candidate.value
    if (!course) return 0
    const total = course.recommendCount + course.dislikeCount
    return total > 0 ? Math.round(100 * course.recommendCount / total) : 0
})
async function vote(recommended: boolean) {
    const course = candidate.value
    if (!course || busy.value || !requireSession()) return
    busy.value = true
    combo.value++
    try {
        await courseApi.vote(course.id, recommended)
    } catch (e) {
        combo.value--
        toast.error((e as Error).message)
    } finally {
        busy.value = false
    }
}
</script>
<template>
    <HlCard variant="tile" line="course" class="pk">
        <header><strong>选课 PK</strong><RouterLink to="/courses/pk">完整擂台 →</RouterLink></header>
        <HlSkeleton v-if="loading" height="6rem" />
        <template v-else-if="candidate">
            <div :key="candidate.id" class="candidate" :class="{ 'hl-anim-fade-up': combo }">
                <HlChip line="course" active class="hl-mono">{{ candidate.code }}</HlChip>
                <h2 class="hl-display">{{ candidate.name }}</h2>
                <span class="hl-mono">★ {{ candidate.rating.toFixed(1) }} · 推荐率 {{ rate }}%</span>
                <meter min="0" max="100" :value="rate" aria-label="推荐率">{{ rate }}%</meter>
            </div>
        </template>
        <p v-else>{{ combo ? '本轮课程已投完' : '暂无候选课程' }}</p>
        <div v-if="combo" :key="combo" class="combo hl-anim-stamp" role="status"><HlChip variant="sun">连投 ×{{ combo }}</HlChip></div>
        <div v-if="candidate && !loading" class="votes">
            <HlButton variant="line" data-line="life" size="sm" :disabled="busy" @click="vote(false)">✗ 劝退</HlButton>
            <HlButton variant="line" data-line="qa" size="sm" :disabled="busy" @click="vote(true)">✓ 推荐</HlButton>
        </div>
    </HlCard>
</template>
<style scoped>
.pk, .candidate { display: flex; flex-direction: column; align-items: flex-start; gap: var(--hl-space-2); min-width: 0; }
.pk header, .votes { width: 100%; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--hl-space-2); }
.pk header { font-size: var(--hl-text-sm); color: var(--hl-ink-2); }
.candidate { width: 100%; overflow-wrap: anywhere; }
.candidate h2 { margin: 0; font-size: var(--hl-text-xl); }
.candidate > span:last-of-type { font-size: var(--hl-text-sm); color: var(--hl-ink-2); }
.candidate meter { width: 100%; height: var(--hl-space-2); appearance: none; background: var(--hl-course-soft); border: 0; border-radius: var(--hl-radius-pill); }
meter::-webkit-meter-bar { height: 100%; border: 0; background: var(--hl-course-soft); }
meter::-webkit-meter-optimum-value { background: var(--hl-course-fill); }
meter::-moz-meter-bar { background: var(--hl-course-fill); }
.votes { margin-top: auto; padding-top: var(--hl-space-2); }
.votes button { flex: 1; }
@media (max-width: 1023.98px) {
    .pk header a { min-height: 44px; display: inline-flex; align-items: center; }
}
</style>
