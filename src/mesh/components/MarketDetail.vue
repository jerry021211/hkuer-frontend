<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { HlAvatar, HlButton, HlCard, HlChip, HlField, HlIcon, HlSelect, HlSkeleton, HlState, HlTicket, toast } from '@/design'
import { api } from '@/utils/request'
import { contentApi, dateText, plainText, type MeshPost } from '../api'
import { social } from '../social-api'
import { requireSession, meshUser } from '../session'
import ContentManagement from './ContentManagement.vue'
import ImageViewer from './ImageViewer.vue'
import { marketPrice } from './ListingCard.vue'

const props = defineProps<{ id: string; standalone?: boolean }>()
const emit = defineEmits<{ close: []; changed: [] }>()
const router = useRouter()
const post = ref<MeshPost>(), busy = ref(false), error = ref(''), zoom = ref(false), ding = ref(false)
const statuses = [{ value: 'selling', label: '在售' }, { value: 'reserved', label: '已预定' }, { value: 'sold', label: '已售出' }]
let sequence = 0
async function load() {
    const stamp = ++sequence
    error.value = ''
    try {
        const result = await contentApi.detail(props.id)
        if (result.kind !== 'market') throw Error('商品不存在')
        if (stamp === sequence) post.value = result
    } catch (e) { if (stamp === sequence) error.value = (e as Error).message }
}
watch(() => [props.id, meshUser.value?.userId], () => { post.value = undefined; zoom.value = false; void load() }, { immediate: true })
async function favorite() {
    const p = post.value
    if (!p || busy.value || !requireSession()) return
    const previous = !!p.favorited, count = p.favoriteCount || 0
    p.favorited = !previous
    p.favoriteCount = Math.max(0, count + (previous ? -1 : 1))
    busy.value = true
    ding.value = true
    try { await contentApi.favorite(p.id, p.favorited); emit('changed') }
    catch (e) { p.favorited = previous; p.favoriteCount = count; toast.error((e as Error).message) }
    finally { busy.value = false }
}
async function contact() {
    const p = post.value
    if (!p?.authorId || busy.value || !requireSession()) return
    busy.value = true
    try { await router.push('/chat/' + await social.start(p.authorId, p.id)) }
    catch (e) { toast.error((e as Error).message) }
    finally { busy.value = false }
}
async function status(value: string) {
    const p = post.value
    if (!p?.own || busy.value) return
    const previous = p.saleStatus
    p.saleStatus = value
    busy.value = true
    try { await api.post('/java/mesh/content/' + p.id + '/status', { status: value }); emit('changed') }
    catch (e) { p.saleStatus = previous; toast.error((e as Error).message) }
    finally { busy.value = false }
}
function close() { if (props.standalone) router.push('/marketplace'); else emit('close') }
function removed() { emit('changed'); close() }
</script>
<template>
    <section class="item-detail" data-line="market">
        <HlButton size="sm" @click="close">← 返回二手集市</HlButton>
        <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="load" />
        <HlSkeleton v-else-if="!post" height="12rem" />
        <div v-else class="canvas">
            <div class="story">
                <HlTicket class="product" line="market">
                    <ImageViewer v-if="post.images?.length" v-model:open="zoom" gallery :images="post.images" :title="post.title" />
                    <div v-else class="placeholder"><HlIcon name="tag" :size="48" /></div>
                    <div class="heading"><HlChip line="market" variant="minibus">二手</HlChip><h1 class="hl-display">{{ post.title }}</h1></div>
                    <template #stub>
                        <strong class="price hl-mono">{{ marketPrice(post.price) }}</strong>
                        <HlChip v-if="post.negotiable" variant="sun">可议价</HlChip>
                        <HlChip v-if="post.saleStatus === 'sold' || post.saleStatus === 'reserved'" variant="sun" class="sale" :class="{ sold: post.saleStatus === 'sold' }">
                            {{ post.saleStatus === 'sold' ? '已售' : '已预定' }}
                        </HlChip>
                    </template>
                </HlTicket>
                <HlCard line="market" class="description">
                    <div class="row">
                        <HlChip v-for="(attr, i) in [post.brand, post.tradeLocation, post.conditionLabel].filter(Boolean)" :key="i" line="market" variant="soft">{{ attr }}</HlChip>
                    </div>
                    <p v-if="post.content" class="copy">{{ plainText(post.content) }}</p>
                    <div class="row tags"><RouterLink v-for="tag in post.tags" :key="tag" :to="{ path: '/marketplace', query: { tags: tag } }"><HlChip line="market" interactive>#{{ tag }}</HlChip></RouterLink></div>
                    <small>{{ dateText(post.createdAt) }} · {{ post.viewCount || 0 }} 次浏览</small>
                </HlCard>
            </div>
            <aside>
                <HlCard variant="tile" line="market" class="seller">
                    <div class="row"><HlAvatar :src="post.authorAvatar" :name="post.authorName" :size="40" />
                        <RouterLink v-if="post.authorId" :to="'/u/' + post.authorId"><strong>{{ post.authorName }}</strong></RouterLink><strong v-else>匿名卖家</strong></div>
                    <HlButton v-if="!post.own" variant="line" :disabled="busy || !post.authorId" @click="contact"><HlIcon name="chat" />联系卖家</HlButton>
                    <HlField v-else label="商品状态" for-id="sale-status"><HlSelect id="sale-status" :model-value="post.saleStatus || 'selling'" :options="statuses" :disabled="busy" @update:model-value="status" /></HlField>
                    <HlButton :variant="post.favorited ? 'sun' : 'secondary'" :aria-pressed="!!post.favorited" :disabled="busy"
                        :class="{ 'hl-anim-ding': ding }" @animationend="ding = false" @click="favorite"><HlIcon name="bookmark" />{{ post.favorited ? '取消收藏' : '收藏' }} {{ post.favoriteCount || 0 }}</HlButton>
                    <ContentManagement v-if="post.own" :id="post.id" :status="post.status" @changed="removed" />
                </HlCard>
                <HlCard class="safety"><strong><HlIcon name="shield" /> 安全交易提示</strong><p>社区仅提供信息展示，交易在线下完成。请当面验货后付款，谨防诈骗。如遇问题商品请举报。</p></HlCard>
            </aside>
        </div>
    </section>
</template>
<style scoped>
.item-detail, .canvas, .story, aside, .seller, .description { display: grid; min-width: 0; gap: var(--hl-space-4); align-content: start; }
.item-detail { overflow-wrap: anywhere; }
.item-detail > button { justify-self: start; }
.product :deep(.hl-ticket__body) { padding: 0; }
.product :deep(.hl-ticket__stub) { justify-content: start; flex-wrap: wrap; }
.heading { padding: var(--hl-space-4); }
.heading h1 { margin: var(--hl-space-2) 0 0; font-size: var(--hl-text-3xl); }
.placeholder { display: grid; place-items: center; min-height: 8rem; background: var(--hl-market-soft); color: var(--hl-market-text); }
.price { background: var(--hl-market-fill); color: var(--hl-market-on-fill); padding: 0 var(--hl-space-2); border-radius: var(--hl-radius-sm); font-size: var(--hl-text-xl); }
.sale { transform: rotate(-6deg); margin-inline-start: auto; }
.sold { background: var(--hl-danger-soft); color: var(--hl-danger-text); }
.row { display: flex; gap: var(--hl-space-2); flex-wrap: wrap; align-items: center; }
.row:empty { display: none; }
.row .hl-chip { white-space: normal; }
.tags a, .seller a { display: inline-flex; align-items: center; min-height: 44px; }
.copy { white-space: pre-wrap; margin: 0; }
.safety { background: var(--hl-market-soft); }
.safety p, .description small { color: var(--hl-ink-2); font-size: var(--hl-text-sm); }
.safety p { margin: var(--hl-space-2) 0 0; }
@media (min-width: 1024px) { .canvas { grid-template-columns: minmax(0, 1fr) 360px; } aside { align-self: start; position: sticky; top: calc(var(--hl-dock-height) + var(--hl-space-4)); } }
</style>
