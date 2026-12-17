<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HlButton, HlChip, HlIcon, HlInput, HlSegmented, HlSelect, HlSkeleton, HlState, navigateWithTransition, toast } from '@/design'
import { regions } from '../regions'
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
const tags = ['家具', '电器', '厨具', '数码', '免费', '书桌', '椅子', '床垫', '宜家', '全新', '西营盘', '可议价', '自取']
const region = ref('')
const regionOptions = regions.map(value => ({ value, label: value }))
const sortOptions = [{ value: 'latest', label: '最新' }, { value: 'low', label: '价格从低到高' }, { value: 'high', label: '价格从高到低' }]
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
        const data = await contentApi.list({
            kind, keyword: searchTerm.value, category: category.value, tag: tag.value, region: region.value || undefined,
            sort: sort.value, current: page.value, size: 48
        })
        if (stamp !== sequence) return
        items.value = data.records
        total.value = data.total
        if (page.value > pages.value) page.value = pages.value
    } catch (e) { if (stamp === sequence) error.value = (e as Error).message }
    finally { if (stamp === sequence) loading.value = false }
}
watch([sort, category, region, searchTerm], () => { page.value = 1 }, { flush: 'sync' })
let lastTag = tag.value
watch([() => route.fullPath, () => meshUser.value?.userId, page, sort, category, region, searchTerm], () => {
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
        <header class="board-head">
            <div>
                <h1>{{ market ? '二手集市' : '租房找室友' }}</h1>
                <p>{{ market ? '校园闲置物品转让与求购' : '浏览房源、求租信息与室友需求' }}</p>
            </div>
            <HlButton variant="primary" @click="create">{{ market ? '发布二手' : '发布租房' }}</HlButton>
        </header>
        <div class="toolbar">
            <form @submit.prevent="search">
                <HlInput v-model="keyword" type="search" :placeholder="market ? '商品、品牌、地点' : '房源、室友、地点'" />
                <HlButton type="submit" size="sm" icon-only aria-label="搜索"><HlIcon name="search" /></HlButton>
            </form>
            <template v-if="market">
                <HlSelect v-model="sort" :options="sortOptions" aria-label="商品排序" />
                <button v-if="tag && !tags.includes(tag)" class="filter" @click="filterTag(tag)"><HlChip active>{{ tag }} ×</HlChip></button>
                <button v-for="t in tags" :key="t" class="filter" :aria-pressed="tag === t" @click="filterTag(t)">
                    <HlChip :active="tag === t" interactive>{{ t }}</HlChip>
                </button>
            </template>
            <template v-else>
                <HlSegmented v-model="category" :options="rentalTypes" aria-label="租房类型" />
                <HlSelect v-model="region" :options="regionOptions" placeholder="全部地区" aria-label="地区" />
            </template>
        </div>
        <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="load" />
        <HlSkeleton v-else-if="loading" height="12rem" />
        <HlState v-else-if="!display.length" :title="market ? '暂无商品' : '暂无租房信息'" description="发布一条，连接需要的同学" action-label="发布" @action="create" />
        <div v-else :class="market ? 'products' : 'rentals'">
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
.exchange { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; text-align: left; }
.board-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; }
.board-head > div { min-width: 0; }
.board-head h1, .board-head p { margin: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.board-head h1 { font-size: 20px; font-weight: 600; }
.board-head p { color: var(--hl-ink-3); font-size: var(--hl-text-sm); }
.toolbar { display: flex; align-items: center; gap: 8px; overflow-x: auto; scrollbar-width: none; padding-block: 4px; }
.toolbar > * { flex: none; }
.toolbar form { display: flex; align-items: center; gap: 6px; }
.toolbar .hl-input-wrap { width: 220px; min-height: 36px; padding: 0 10px; }
.toolbar .hl-select { width: auto; height: 36px; padding: 0 10px; font-size: var(--hl-text-sm); }
.toolbar :deep(.hl-input) { font-size: var(--hl-text-sm); }
.filter { display: flex; align-items: center; padding: 0; border: 0; background: none; cursor: pointer; }
@media (max-width: 639px) {
    .toolbar .hl-input-wrap { width: 158px; }
    .filter { min-height: 32px; }
}
.products, .rentals { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.products { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.pager { display: flex; align-items: center; justify-content: center; gap: 12px; }
@media (max-width: 1279.98px) {
    .products { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 1023.98px) {
    .products { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
}
</style>
