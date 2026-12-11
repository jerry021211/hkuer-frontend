<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HlButton, HlCard, HlChip, HlIcon, HlInput, HlSegmented, HlSkeleton, HlState, navigateWithTransition, toast } from '@/design'
import { contentApi, type MeshPost } from '../api'
import { meshUser, requireSession } from '../session'
import ListingCard from '../components/ListingCard.vue'

defineOptions({ name: 'CommercePage' })
const route = useRoute(), router = useRouter()
const listPath = route.path
const market = route.meta.section === 'market'
const kind = market ? 'market' : 'rental'
const items = ref<MeshPost[]>([])
const keyword = ref('')
const searchTerm = ref('')
const category = ref('')
const sort = ref('latest')
const page = ref(1), total = ref(0), loading = ref(true), error = ref('')
const pages = computed(() => Math.max(1, Math.ceil(total.value / 48)))
const tag = computed(() => String(route.query.tags || ''))
const tags = ['🪑 家具', '🔌 电器', '🍳 厨具', '📱 数码', '🎁 免费', '📐 书桌', '💺 椅子', '🛏️ 床垫', '🛋️ 宜家', '✨ 全新', '📍 西营盘', '💬 可议价', '🤝 自取']
const sortOptions = [{ value: 'latest', label: '最新' }, { value: 'low', label: '低价' }, { value: 'high', label: '高价' }]
const rentalTypes = [{ value: '', label: '全部' }, { value: 'listing', label: '房源' }, { value: 'roommate', label: '找室友' }, { value: 'wanted', label: '找房源' }]
const display = computed(() => {
    if (sort.value === 'low') return [...items.value].sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))
    if (sort.value === 'high') return [...items.value].sort((a, b) => (b.price ?? -1) - (a.price ?? -1))
    return items.value
})
let sequence = 0
async function load() {
    const stamp = ++sequence
    if (route.path !== listPath) return
    if (route.query.id) {
        await router.replace(listPath + '/' + encodeURIComponent(String(route.query.id)))
        return
    }
    loading.value = true
    error.value = ''
    try {
        const data = await contentApi.list({ kind, keyword: searchTerm.value, category: category.value, tag: tag.value, sort: sort.value, current: page.value, size: 48 })
        if (stamp !== sequence) return
        items.value = data.records
        total.value = data.total
        if (page.value > pages.value) page.value = pages.value
    } catch (e) { if (stamp === sequence) error.value = (e as Error).message }
    finally { if (stamp === sequence) loading.value = false }
}
watch([sort, category, searchTerm], () => { page.value = 1 }, { flush: 'sync' })
let lastTag = tag.value
watch([() => route.fullPath, () => meshUser.value?.userId, page, sort, category, searchTerm], () => {
    if (route.path === listPath && tag.value !== lastTag) {
        lastTag = tag.value
        if (page.value !== 1) { page.value = 1; return }
    }
    void load()
}, { immediate: true })
function filterTag(value: string) {
    router.replace({ path: listPath, query: { ...route.query, tags: tag.value === value ? undefined : value } })
}
function search() {
    if (keyword.value === searchTerm.value && page.value === 1) void load()
    else { page.value = 1; searchTerm.value = keyword.value }
}
function detailPath(p: MeshPost) {
    return (market ? '/marketplace/' : p.rentalType === 'listing' ? '/rental/' : '/roommates/') + p.id
}
async function open(event: MouseEvent, item: MeshPost) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    try { await navigateWithTransition(router, detailPath(item), (event.currentTarget as HTMLElement).firstElementChild as HTMLElement) }
    catch (e) { toast.error((e as Error).message) }
}
function create() { if (requireSession()) router.push('/create/' + kind) }
</script>
<template>
    <section class="exchange" :data-line="kind">
        <HlCard :line="kind" variant="tile" filled class="hero">
            <header><div><h1 class="hl-display">{{ market ? '二手集市' : '租房找室友' }}</h1>
                <p>{{ market ? 'HKU 学生二手集市 · 好物等你淘' : 'HKU 学生租房 & 找室友平台' }}</p></div>
                <HlButton variant="primary" @click="create">＋ 发布</HlButton>
            </header>
            <div v-if="market" class="tools">
                <form @submit.prevent="search"><HlInput id="market-search" v-model="keyword" type="search" placeholder="搜索商品、品牌、地点…">
                    <template #prefix><label for="market-search"><HlIcon name="search" /><span class="hl-sr-only">搜索商品</span></label></template>
                </HlInput><HlButton type="submit">搜索</HlButton></form>
                <HlSegmented v-model="sort" :options="sortOptions" aria-label="商品排序" />
            </div>
            <HlSegmented v-else v-model="category" :options="rentalTypes" aria-label="租房类型" />
        </HlCard>
        <nav v-if="market" class="stickers" aria-label="筛选商品">
            <button v-if="tag && !tags.some(t => t.endsWith(' ' + tag))" @click="filterTag(tag)"><HlChip active>{{ tag }} ×</HlChip></button>
            <button v-for="t in tags" :key="t" :aria-pressed="tag === t.split(' ')[1]" @click="filterTag(t.split(' ')[1]!)">
                <HlChip line="market" :active="tag === t.split(' ')[1]" interactive>{{ t }}</HlChip>
            </button>
        </nav>
        <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="load" />
        <HlSkeleton v-else-if="loading" height="12rem" />
        <HlState v-else-if="!display.length" :title="market ? '暂无商品' : '暂无租房信息'" description="发布一条，连接需要的同学" action-label="发布" @action="create" />
        <div v-else :class="market ? 'tickets' : 'keys'">
            <a v-for="p in display" :key="p.id" :href="router.resolve(detailPath(p)).href" @click="open($event, p)">
                <ListingCard :post="p" :mode="kind" />
            </a>
        </div>
        <nav v-if="total > 48" class="pager" aria-label="列表分页">
            <HlButton size="sm" :disabled="loading || page <= 1" @click="page--">上一页</HlButton>
            <span class="hl-mono">{{ page }} / {{ pages }}</span><HlButton size="sm" :disabled="loading || page >= pages" @click="page++">下一页</HlButton>
        </nav>
    </section>
</template>
<style scoped>
.exchange, .hero { display: grid; min-width: 0; gap: var(--hl-space-4); }
.hero header, .tools, .pager { display: flex; align-items: center; justify-content: space-between; gap: var(--hl-space-3); flex-wrap: wrap; }
.hero h1 { margin: 0; font-size: var(--hl-text-3xl); }
.hero p { margin: var(--hl-space-1) 0 0; }
.tools form { flex: 1 1 16rem; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--hl-space-2); color: var(--hl-ink); }
.hero .hl-segmented { justify-self: start; min-width: 0; }
.stickers { display: flex; gap: var(--hl-space-2); overflow-x: auto; scrollbar-width: none; padding: var(--hl-space-1); }
.stickers::-webkit-scrollbar { display: none; }
.stickers button { padding: 0; background: none; border: 0; cursor: pointer; }
.tickets { column-count: 3; column-gap: var(--hl-space-4); }
.tickets a { display: inline-block; width: 100%; break-inside: avoid; margin-bottom: var(--hl-space-4); vertical-align: top; }
.keys { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--hl-space-4); }
.keys a { min-width: 0; }
.pager { justify-content: center; }
@media (max-width: 1023.98px) {
    .tickets { column-count: 2; column-gap: var(--hl-space-2); }
    .stickers button, .hero :deep(.hl-segmented__item) { min-height: 44px; }
    .keys { grid-template-columns: minmax(0, 1fr); }
}
</style>
