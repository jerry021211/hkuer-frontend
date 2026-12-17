<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { contentApi, plainText, type MeshPost } from '../api'
import { courses, type Course } from '../course-api'
import { HlButton, HlCard, HlChip, HlIcon, HlInput, HlSegmented, HlSkeleton, HlState, LINE_MAP, type LineKey } from '@/design'
const route = useRoute(),
    router = useRouter(),
    query = ref(String(route.query.q || '')),
    tab = ref('all'),
    loading = ref(false),
    error = ref(''),
    elapsed = ref(0),
    page = ref(1)
type Hit = { id: string; kind: LineKey; title: string; description: string; path: string }
const groups = ref<Record<string, { total: number; records: Hit[] }>>({})
const tabs = [{ value: 'all', label: '全部' }, ...(['qa', 'course', 'job', 'life'] as const)
    .map(line => ({ value: line, label: LINE_MAP[line].label, line }))]
const total = computed(() =>
    tab.value === 'all'
        ? Object.values(groups.value).reduce((sum, g) => sum + g.total, 0)
        : groups.value[tab.value]?.total || 0
)
const records = computed(() =>
    tab.value === 'all' ? Object.values(groups.value).flatMap((g) => g.records) : groups.value[tab.value]?.records || []
)
let sequence = 0
const pages = computed(() => Math.max(1, Math.ceil((tab.value === 'all'
    ? Math.max(0, ...Object.values(groups.value).map(g => g.total)) : total.value) / 10)))
const keyword = computed(() => String(route.query.q || ''))
function parts(text: string) {
    const q = keyword.value.trim()
    if (!q) return [{ text, hit: false }]
    const result: { text: string; hit: boolean }[] = []
    let start = 0,
        index = 0
    while ((index = text.toLocaleLowerCase().indexOf(q.toLocaleLowerCase(), start)) !== -1) {
        result.push(
            { text: text.slice(start, index), hit: false },
            { text: text.slice(index, index + q.length), hit: true }
        )
        start = index + q.length
    }
    result.push({ text: text.slice(start), hit: false })
    return result
}
function postHit(p: MeshPost): Hit {
    return {
        id: p.id,
        kind: p.kind as LineKey,
        title: p.title,
        description: plainText(p.content).slice(0, 180),
        path: (p.kind==='job'?'/jobs/':p.kind==='life'?'/life/':'/question/') + p.id
    }
}
function courseHit(c: Course): Hit {
    return {
        id: c.id,
        kind: 'course',
        title: c.code + ' ' + c.name,
        description: c.subtitle || c.subject,
        path: '/courses/' + c.id
    }
}
async function load() {
    const stamp = ++sequence
    loading.value = true
    error.value = ''
    const start = performance.now()
    try {
        const kinds = tab.value === 'all' ? ['qa', 'course', 'job', 'life'] : [tab.value]
        const results = await Promise.all(
            kinds.map(async (kind) => {
                if (kind === 'course') {
                    const r = await courses.list({ keyword: keyword.value, current: page.value, size: 10 })
                    return [kind, { total: r.total, records: r.records.map(courseHit) }] as const
                }
                const r = await contentApi.list({ kind, keyword: keyword.value, current: page.value, size: 10 })
                return [kind, { total: r.total, records: r.records.map(postHit) }] as const
            })
        )
        if (stamp === sequence) {
            groups.value = Object.fromEntries(results)
            elapsed.value = (performance.now() - start) / 1000
        }
    } catch (e) {
        if (stamp === sequence) error.value = (e as Error).message
    } finally {
        if (stamp === sequence) loading.value = false
    }
}
watch(
    () => route.query.q,
    () => {
        query.value = String(route.query.q || '')
        page.value = 1
    },
    { immediate: true }
)
watch(tab, () => {
    page.value = 1
})
watch([keyword, tab, page], load, { immediate: true })
function search() {
    router.replace({ path: '/search', query: { q: query.value } })
    if (query.value === String(route.query.q || '')) load()
}
</script>
<template>
    <section class="results">
        <form class="query" @submit.prevent="search">
            <HlInput v-model="query" type="search" placeholder="搜索问题、课程、求职、生活…" id="mesh-search-query">
                <template #prefix><label for="mesh-search-query"><HlIcon name="search" /><span class="hl-sr-only">搜索关键词</span></label></template>
            </HlInput>
            <HlButton type="submit" variant="primary">搜索</HlButton>
        </form>
        <header>
            <h1 class="hl-display">“{{ keyword }}” 的搜索结果</h1>
            <p>找到 {{ total }} 条结果 · 用时 <span class="hl-mono">{{ elapsed.toFixed(2) }}</span> 秒</p>
        </header>
        <HlSegmented v-model="tab" :options="tabs" aria-label="搜索范围" />
        <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="load" />
        <HlSkeleton v-else-if="loading" height="7rem" />
        <HlState v-else-if="!records.length" title="没有找到相关内容" description="试试其他关键词" />
        <div v-else class="list">
            <RouterLink v-for="r in records" :key="r.kind + r.id" :to="r.path">
                <HlCard :line="r.kind" interactive>
                    <HlChip :line="r.kind" variant="minibus">{{ LINE_MAP[r.kind].label }}</HlChip>
                    <h2><template v-for="(p, i) in parts(r.title)" :key="i"><mark v-if="p.hit">{{ p.text }}</mark><template v-else>{{ p.text }}</template></template></h2>
                    <p><template v-for="(p, i) in parts(r.description)" :key="i"><mark v-if="p.hit">{{ p.text }}</mark><template v-else>{{ p.text }}</template></template></p>
                </HlCard>
            </RouterLink>
        </div>
        <nav v-if="pages > 1" aria-label="结果分页">
            <HlButton size="sm" :disabled="loading || page <= 1" @click="page--">上一页</HlButton>
            <span class="hl-mono">{{ page }} / {{ pages }}</span>
            <HlButton size="sm" :disabled="loading || page >= pages" @click="page++">下一页</HlButton>
        </nav>
    </section>
</template>
<style scoped>
.results { max-width: 780px; margin: auto; text-align: left; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--hl-space-4); min-width: 0; overflow-wrap: anywhere; }
.query { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--hl-space-2); }
.results h1, .results h2, .results p { margin: 0; }
.results h1 { font-size: 20px; line-height: 1.4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.results h2 { font-size: 16px; font-weight: 600; margin-block: var(--hl-space-2); }
.results p { font-size: 14px; color: var(--hl-ink-2); }
.results mark { background: var(--hl-sun-soft); color: var(--hl-ink); }
.results .hl-segmented { justify-self: start; min-width: 0; }
.results nav { display: flex; align-items: center; justify-content: center; gap: var(--hl-space-3); }
.list { overflow: hidden; border: var(--hl-card-border); border-radius: var(--hl-radius-card); background: var(--hl-surface); }
.list > a { display: block; }
.list > a + a { border-top: var(--hl-card-border); }
.list .hl-card { border: 0; border-radius: 0; }
.list a:hover h2 { color: var(--hl-accent-text); }
</style>
