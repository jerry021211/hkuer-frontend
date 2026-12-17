<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { HlAvatar, HlButton, HlCard, HlChip, HlField, HlIcon, HlSelect, HlSkeleton, HlState, toast } from '@/design'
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
const post = ref<MeshPost>(), busy = ref(false), error = ref(''), zoom = ref(false)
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
                <HlCard class="product" line="market">
                    <ImageViewer v-if="post.images?.length" v-model:open="zoom" gallery :images="post.images" :title="post.title" />
                    <div v-else class="placeholder"><HlIcon name="tag" :size="48" /></div>
                    <div class="heading"><HlChip line="market" variant="minibus">二手</HlChip><h1 class="hl-display">{{ post.title }}</h1></div>
                    <div class="row price">
                        <strong class="hl-numeric">{{ marketPrice(post.price) }}</strong>
                        <small v-if="post.negotiable">可议价</small>
                        <span v-if="post.status === 2" class="sale">已下架</span>
                        <span v-else-if="post.saleStatus === 'sold' || post.saleStatus === 'reserved'" class="sale">
                            {{ post.saleStatus === 'sold' ? '已售' : '已预定' }}
                        </span>
                    </div>
                </HlCard>
                <HlCard line="market" class="description">
                    <div class="metadata">{{ [post.brand, post.tradeLocation, post.conditionLabel].filter(Boolean).join(' · ') }}</div>
                    <p v-if="post.content" class="copy">{{ plainText(post.content) }}</p>
                    <div class="row tags"><RouterLink v-for="tag in post.tags" :key="tag" :to="{ path: '/marketplace', query: { tags: tag } }"><HlChip line="market" interactive>#{{ tag }}</HlChip></RouterLink></div>
                    <small>{{ dateText(post.createdAt) }} · {{ post.viewCount || 0 }} 次浏览</small>
                </HlCard>
            </div>
            <aside>
                <HlCard variant="tile" line="market" class="seller">
                    <div class="row"><HlAvatar :src="post.authorAvatar" :name="post.authorName" :size="40" />
                        <RouterLink v-if="post.authorId" :to="'/u/' + post.authorId"><strong>{{ post.authorName }}</strong></RouterLink><strong v-else>匿名卖家</strong></div>
                    <HlButton v-if="!post.own" variant="primary" :disabled="busy || !post.authorId" @click="contact"><HlIcon name="chat" />联系卖家</HlButton>
                    <HlField v-else label="商品状态" for-id="sale-status"><HlSelect id="sale-status" :model-value="post.saleStatus || 'selling'" :options="statuses" :disabled="busy" @update:model-value="status" /></HlField>
                    <HlButton variant="secondary" :aria-pressed="!!post.favorited" :disabled="busy"
                        @click="favorite"><HlIcon name="bookmark" />{{ post.favorited ? '取消收藏' : '收藏' }} {{ post.favoriteCount || 0 }}</HlButton>
                    <ContentManagement v-if="post.own" :id="post.id" :status="post.status" @changed="removed" />
                </HlCard>
                <HlCard class="safety"><strong><HlIcon name="shield" /> 安全交易提示</strong><p>社区仅提供信息展示，交易在线下完成。请当面验货后付款，谨防诈骗。如遇问题商品请举报。</p></HlCard>
            </aside>
        </div>
    </section>
</template>
<style scoped>
.item-detail, .canvas, .story, aside, .seller, .description { display: grid; min-width: 0; gap: var(--hl-space-4); align-content: start; }
.item-detail { text-align: left; overflow-wrap: anywhere; }
.item-detail > button { justify-self: start; }
.heading h1 { margin: 6px 0; font-size: 24px; line-height: 1.4; font-weight: 600; }
.placeholder { display: grid; place-items: center; min-height: 8rem; background: var(--hl-surface-sunken); color: var(--hl-ink-3); }
.price strong { font-size: 20px; font-weight: 600; }
.metadata { font-size: 14px; color: var(--hl-ink-2); }
.metadata:empty { display: none; }
.row { display: flex; gap: var(--hl-space-2); flex-wrap: wrap; align-items: center; }
.row:empty { display: none; }
.row .hl-chip { white-space: normal; }
.tags a, .seller a { display: inline-flex; align-items: center; min-height: 44px; }
.hl-btn[aria-pressed="true"] { background: var(--hl-accent-soft); color: var(--hl-accent-text); }
.sale { padding: 3px 9px; background: var(--hl-surface-sunken); color: var(--hl-ink-2); border-radius: var(--hl-radius-pill); font-size: 13px; }
.copy { font-size: 16px; line-height: 1.75; white-space: pre-wrap; margin: 0; }
.seller strong, .safety strong { font-weight: 600; }
.safety p, .description small { color: var(--hl-ink-2); font-size: var(--hl-text-sm); }
.safety p { margin: var(--hl-space-2) 0 0; }
@media (min-width: 1024px) { .canvas { grid-template-columns: minmax(0, 1fr) 300px; } aside { align-self: start; position: sticky; top: calc(var(--hl-dock-height) + var(--hl-space-4)); } }
</style>
