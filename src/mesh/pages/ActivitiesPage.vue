<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HlButton, HlIcon, HlSegmented, HlSelect, HlSkeleton, HlState } from '@/design'
import { activities, activityCategories, type Activity, type Mine } from '../activity-api'
import { hkTime, registrationLabel } from '../activity'
import { authDialog } from '../session'
import { useActivityAccount } from '../useActivityAccount'
import ActivityPoster from '../components/ActivityPoster.vue'

const props = defineProps<{ personal?: boolean }>()
const route = useRoute(), router = useRouter()
const filters = [
    { value: '', label: '全部' }, { value: 'OPEN', label: '可报名' }, { value: 'UPCOMING', label: '即将开放' },
    { value: 'FULL', label: '已满' }, { value: 'CLOSED', label: '已截止' }, { value: 'ENDED', label: '已结束' }
] as const
const categories = activityCategories.map(value => ({ value, label: value }))
const phase = computed(() => filters.find(f => f.value === route.query.phase)?.value)
const category = computed(() => activityCategories.find(c => c === route.query.category))
const page = computed(() => Math.max(1, Math.min(10000, Math.trunc(Number(route.query.page)) || 1)))
const account = useActivityAccount()
const userId = computed(() => props.personal ? account.value : undefined)
const items = ref<{ activity: Activity; registration?: Mine }[]>([])
const pages = ref(0), error = ref(''), loading = ref(false)
let sequence = 0

function filter(p: number, changes: { phase?: string; category?: string } = {}) {
    const query = { phase: phase.value, category: category.value, ...changes }
    void router.replace({ query: { phase: query.phase || undefined, category: query.category || undefined, page: p > 1 ? p : undefined } })
}

async function load() {
    const request = ++sequence
    error.value = ''
    if (props.personal && !userId.value) return
    loading.value = true
    try {
        const params = { current: page.value, size: 12 }
        const data = props.personal
            ? await activities.history(params)
            : await activities.list({ ...params, phase: phase.value, category: category.value })
        if (request !== sequence) return
        pages.value = data.pages
        if (page.value > Math.max(1, data.pages)) return filter(Math.max(1, data.pages))
        items.value = data.records.map(row => 'activity' in row ? row : { activity: row })
    } catch (e) {
        if (request === sequence) error.value = (e as Error).message || '请稍后重试'
    } finally {
        if (request === sequence) loading.value = false
    }
}
watch([userId, page, phase, category], () => {
    items.value = []
    pages.value = 0
    void load()
}, { immediate: true, flush: 'sync' })
function resume() {
    if (!document.hidden && !loading.value) void load()
}
onMounted(() => document.addEventListener('visibilitychange', resume))
onBeforeUnmount(() => {
    sequence++
    document.removeEventListener('visibilitychange', resume)
})
</script>

<template>
    <section class="activities">
        <header class="heading">
            <div>
                <h1 class="hl-display">{{ personal ? '我的活动' : '校园活动' }}</h1>
                <p>所有时间均为香港时间</p>
            </div>
            <RouterLink class="switch" :to="personal ? '/activities' : '/me/activities'">
                <HlIcon :name="personal ? 'flag' : 'user'" :size="16" />
                {{ personal ? '全部活动' : '我的活动' }}
                <HlIcon name="chevronRight" :size="16" />
            </RouterLink>
        </header>
        <div v-if="!personal" class="filters">
            <HlSegmented :model-value="phase || ''" :options="[...filters]" aria-label="活动状态"
                @update:model-value="filter(1, { phase: $event })" />
            <HlSelect :model-value="category" placeholder="所有类别" aria-label="活动类别"
                :options="categories" @update:model-value="filter(1, { category: $event })" />
        </div>
        <HlState v-if="personal && !userId" kind="gated" title="登录查看我的活动"
            description="查看已报名和退出的活动，管理你的名额。" action-label="登录" @action="authDialog = 'login'" />
        <HlState v-else-if="error" kind="error" :description="error" action-label="重新加载" @action="load" />
        <div v-else-if="loading && !items.length" class="grid" aria-label="正在加载活动">
            <HlSkeleton v-for="i in 3" :key="i" height="316px" />
        </div>
        <HlState v-else-if="!items.length" :title="personal ? '还没有报名记录' : '暂无活动'"
            :description="personal ? '去看看近期有哪些校园活动。' : phase || category ? '试试其他状态或类别。' : '新的校园活动会在这里发布。'"
            :action-label="personal ? '浏览活动' : phase || category ? '清除筛选' : '刷新'"
            @action="personal ? router.push('/activities') : phase || category ? filter(1, { phase: '', category: '' }) : load()" />
        <div v-else class="grid">
            <RouterLink v-for="{ activity: a, registration } in items" :key="a.id" :to="'/activities/' + a.id" class="card">
                <ActivityPoster :activity="a" />
                <div class="body">
                    <div class="meta">
                        <strong :class="{ active: a.status !== 'CANCELLED' && (registration ? registration.status === 'CONFIRMED' : a.phase === 'OPEN') }">
                            {{ registrationLabel(a, registration) }}
                        </strong>
                        <span v-if="registration && a.phase === 'ENDED'">已结束</span>
                        <span v-else-if="a.status !== 'CANCELLED'">{{ a.eligibility === 'HKU' ? '需港大邮箱认证' : '登录即可报名' }}</span>
                    </div>
                    <h2>{{ a.title }}</h2>
                    <p class="organizer">{{ a.organizer }}</p>
                    <div class="facts">
                        <p><HlIcon name="clock" :size="16" />{{ hkTime(a.startsAt, a.endsAt) }}</p>
                        <p><HlIcon name="mapPin" :size="16" /><span>{{ a.location }}</span></p>
                    </div>
                    <footer>
                        <span v-if="a.status === 'CANCELLED'">查看活动详情</span>
                        <span v-else-if="registration?.registrationId">报名编号 {{ registration.registrationId }}</span>
                        <span v-else-if="a.phase === 'UPCOMING'">{{ hkTime(a.opensAt) }} 开放</span>
                        <span v-else-if="a.phase === 'OPEN' || a.phase === 'FULL'">剩余 {{ Math.max(0, a.capacity - a.confirmedCount) }} / {{ a.capacity }} 个名额</span>
                        <span v-else>共 {{ a.capacity }} 个名额</span>
                        <HlIcon name="chevronRight" :size="16" />
                    </footer>
                </div>
            </RouterLink>
        </div>
        <nav v-if="pages > 1" aria-label="活动分页">
            <HlButton :disabled="loading || page <= 1" @click="filter(page - 1)">上一页</HlButton>
            <span>{{ page }} / {{ pages }}</span>
            <HlButton :disabled="loading || page >= pages" @click="filter(page + 1)">下一页</HlButton>
        </nav>
    </section>
</template>

<style scoped>
.activities { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; padding: 12px 0; text-align: left; }
h1, h2, p { margin: 0; }
h1 { font-size: var(--hl-text-4xl); }
.heading, .filters, .meta, footer, .switch, .facts p, nav { display: flex; align-items: center; gap: 8px; }
.heading, .filters, .meta, footer { justify-content: space-between; }
.heading p, .organizer, .meta, footer, .facts, nav { color: var(--hl-ink-2); font-size: var(--hl-text-sm); }
.heading p { margin-top: 6px; }
.activities .switch { color: var(--hl-accent-text); font-weight: 600; font-size: 14px; gap: 6px; padding: 8px 0; }
.filters { flex-wrap: wrap; }
.filters .hl-select { width: auto; height: 36px; padding: 0 12px; font-size: var(--hl-text-sm); }
.grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
.card { display: flex; flex-direction: column; overflow: hidden; background: var(--hl-surface); border: var(--hl-card-border); border-radius: var(--hl-radius-tile); }
.card:hover { border-color: var(--hl-accent); }
.body { display: flex; flex-direction: column; flex: 1; padding: 16px 20px 12px; overflow-wrap: anywhere; }
.meta strong { color: var(--hl-ink-2); }
.meta .active { color: var(--hl-accent-text); }
h2 { font-size: var(--hl-text-xl); line-height: 1.4; margin: 10px 0 4px; }
h2, .organizer, .facts span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.organizer, .facts span { -webkit-line-clamp: 1; }
.facts { display: grid; gap: 5px; padding: 18px 0 14px; margin-top: auto; }
.facts svg, footer svg { flex: none; }
.facts p:first-child, footer { word-break: keep-all; text-wrap: balance; }
footer { border-top: var(--hl-card-border); padding-top: 12px; }
nav { justify-content: center; gap: 14px; }
@media (max-width: 960px) { .grid { grid-template-columns: repeat(2, minmax(0,1fr)); } }
@media (max-width: 620px) {
    .grid { grid-template-columns: minmax(0, 1fr); gap: 14px; }
    .activities { gap: 14px; padding: 6px 0; }
    .filters .hl-segmented { height: 42px; }
    .filters :deep(.hl-segmented__item) { padding: 0 8px; }
    .filters .hl-select { height: 40px; }
    h1 { font-size: var(--hl-text-3xl); }
}
</style>
