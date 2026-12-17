<script setup lang="ts">
import { computed, ref } from 'vue'
import { HlButton, HlCard, HlSkeleton, toast } from '@/design'
import { courses as courseApi, type Course } from '../course-api'
import { requireSession } from '../session'

const props = defineProps<{ courses: Course[]; loading: boolean }>()
const combo = ref(0)
const busy = ref(false)
const candidate = computed(() => props.courses[combo.value])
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
    <HlCard class="pk" line="course">
        <header>
            <h2>选课 PK</h2>
            <span v-if="combo" role="status">连击 ×{{ combo }}</span>
            <RouterLink to="/courses/pk">进入 PK →</RouterLink>
        </header>
        <HlSkeleton v-if="loading" height="96px" />
        <template v-else-if="candidate">
            <RouterLink class="candidate" :to="'/courses/' + candidate.id">
                <strong class="hl-mono">{{ candidate.code }}</strong>
                <span>{{ candidate.name }}</span>
            </RouterLink>
            <div class="rating hl-numeric">
                <span>★</span> {{ Number(candidate.rating).toFixed(1) }}（{{ candidate.reviewCount }} 条评价）
            </div>
            <div class="votes">
                <HlButton variant="secondary" size="sm" :disabled="busy" @click="vote(false)">劝退</HlButton>
                <HlButton variant="secondary" size="sm" :disabled="busy" @click="vote(true)">推荐</HlButton>
            </div>
        </template>
        <span v-else>{{ combo ? '本轮课程已投完' : '暂无候选课程' }}</span>
    </HlCard>
</template>

<style scoped>
header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
h2 { margin: 0; font-size: 14px; font-weight: 600; }
header a { font-size: var(--hl-text-xs); color: var(--hl-ink-3); }
a:hover { color: var(--hl-accent-text); }
.pk { font-size: var(--hl-text-sm); }
header span { margin-right: auto; font-size: 12px; color: var(--hl-ink-3); }
.candidate strong { font-size: 14px; font-weight: 600; }
.candidate span { display: block; color: var(--hl-ink-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rating { color: var(--hl-ink-3); margin: 2px 0 10px; }
.rating span { color: var(--hl-sun); }
.votes { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
</style>
