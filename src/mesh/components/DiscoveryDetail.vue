<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HlAvatar, HlButton, HlCard, HlChip, HlIcon, HlImage, HlSkeleton, HlStars, HlState, toast } from '@/design'
import { contentApi, dateText, type MeshPost } from '../api'
import { sanitizeHtml } from '@/utils/sanitize'
import { requireSession, meshUser } from '../session'
import ContentComments from './ContentComments.vue'
import ContentManagement from './ContentManagement.vue'

const props = defineProps<{ id: string; modal?: boolean }>()
const emit = defineEmits<{ close: []; changed: [] }>()
const router = useRouter()
const route = useRoute()
const post = ref<MeshPost>()
const error = ref('')
const busy = ref(false)
const imageIndex = ref(0)
const job = computed(() => post.value ? post.value.kind === 'job' : route.meta.section === 'job')
const line = computed(() => job.value ? 'job' : 'life')
const listPath = computed(() => job.value ? '/jobs' : '/life')
const labels: Record<string, string> = { 求职经验: '经验分享', 内推: '内推机会', 招聘: '岗位信息', 简历: '简历互评', 行业资讯: '行业洞察' }
const category = computed(() => labels[post.value?.category || ''] || post.value?.category || (job.value ? '求职' : '生活'))
const body = computed(() => {
    const doc = new DOMParser().parseFromString(sanitizeHtml(post.value?.content || ''), 'text/html')
    doc.querySelectorAll('img').forEach(img => img.remove())
    return sanitizeHtml(doc.body.innerHTML)
})
let sequence = 0
async function load() {
    const stamp = ++sequence
    error.value = ''
    try {
        const result = await contentApi.detail(props.id)
        if (stamp === sequence) {
            post.value = result
            imageIndex.value = Math.min(imageIndex.value, Math.max(0, (result.images?.length || 0) - 1))
        }
    } catch (e) { if (stamp === sequence) error.value = (e as Error).message }
}
watch(() => [props.id, meshUser.value?.userId], () => {
    post.value = undefined
    imageIndex.value = 0
    void load()
}, { immediate: true })
async function action(kind: 'like' | 'favorite') {
    const p = post.value
    if (!p || p.status !== 1 || busy.value || !requireSession()) return
    const field = kind === 'like' ? 'liked' : 'favorited'
    const count = kind === 'like' ? 'likeCount' : 'favoriteCount'
    const previous = !!p[field]
    const oldCount = p[count] || 0
    p[field] = !previous
    p[count] = Math.max(0, oldCount + (previous ? -1 : 1))
    busy.value = true
    try {
        await contentApi[kind](p.id, !previous)
        await load()
        emit('changed')
    } catch (e) {
        p[field] = previous
        p[count] = oldCount
        toast.error((e as Error).message)
    } finally { busy.value = false }
}
function removed() {
    emit('changed')
    if (props.modal) emit('close')
    else router.push(listPath.value)
}
function slide(step: number) {
    const count = post.value?.images?.length || 0
    if (count) imageIndex.value = (imageIndex.value + step + count) % count
}
</script>
<template>
    <section class="feature" :data-line="line">
        <HlButton v-if="modal" size="sm" @click="emit('close')">← 返回</HlButton>
        <RouterLink v-else :to="listPath" class="return-link">← 返回{{ job ? '求职' : '生活' }}</RouterLink>
        <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="load" />
        <HlSkeleton v-else-if="!post" height="12rem" />
        <div v-else class="canvas">
            <HlCard variant="tile" :line="line" class="story">
                <div v-if="post.images?.length" class="gallery">
                    <HlImage :key="post.images[imageIndex]" :src="post.images[imageIndex]!" :alt="post.title" ratio="16 / 10" />
                    <div v-if="post.images.length > 1" class="gallery-nav">
                        <HlButton size="sm" icon-only aria-label="上一张图片" @click="slide(-1)"><HlIcon name="arrow" /></HlButton>
                        <output class="hl-mono">{{ imageIndex + 1 }} / {{ post.images.length }}</output>
                        <HlButton size="sm" icon-only aria-label="下一张图片" @click="slide(1)"><HlIcon name="chevronRight" /></HlButton>
                    </div>
                </div>
                <div v-else-if="job" class="emblem"><strong class="hl-display">{{ (post.company || post.title).slice(0, 1) }}</strong><span>{{ post.company || category }}</span></div>
                <div class="row">
                    <HlChip :line="line" variant="minibus">{{ category }}</HlChip>
                    <HlStars v-if="post.rating" :model-value="post.rating" />
                </div>
                <h1 class="hl-display">{{ post.title }}</h1>
                <div v-if="job && (post.company || post.role)" class="row">
                    <HlChip v-if="post.company" line="job" variant="soft">{{ post.company }}</HlChip>
                    <HlChip v-if="post.role" line="job" variant="soft">{{ post.role }}</HlChip>
                </div>
                <div v-if="post.tags?.length" class="row tags">
                    <RouterLink v-for="tag in post.tags" :key="tag" :to="'/tag/' + encodeURIComponent(tag)" @click="emit('close')">
                        <HlChip :line="line" interactive>#{{ tag }}</HlChip>
                    </RouterLink>
                </div>
                <div class="story-text" v-html="body" />
            </HlCard>
            <aside>
                <HlCard :line="line" variant="tile" class="author">
                    <div class="row"><HlAvatar :src="post.authorAvatar" :name="post.authorName" :size="40" />
                        <RouterLink v-if="post.authorId" :to="'/u/' + post.authorId" @click="emit('close')"><strong>{{ post.authorName }}</strong></RouterLink>
                        <strong v-else>{{ post.authorName }}</strong>
                    </div>
                    <time :datetime="post.createdAt">{{ dateText(post.createdAt) }}</time>
                    <div class="stats">{{ post.viewCount || 0 }} 次浏览 <span v-if="post.region">· {{ post.region }}</span></div>
                    <div class="row actions">
                        <HlButton size="sm" variant="ghost" :aria-pressed="!!post.liked" :disabled="busy || post.status !== 1"
                            @click="action('like')">
                            <HlIcon name="heart" :size="16" />点赞 {{ post.likeCount || 0 }}
                        </HlButton>
                        <HlButton size="sm" variant="ghost" :aria-pressed="!!post.favorited" :disabled="busy || post.status !== 1"
                            @click="action('favorite')">
                            <HlIcon name="bookmark" :size="16" />收藏 {{ post.favoriteCount || 0 }}
                        </HlButton>
                        <a v-if="post.status === 1" href="#discovery-comments">评论 {{ post.commentCount || 0 }}</a>
                    </div>
                    <ContentManagement v-if="post.own" :id="post.id" :status="post.status" @changed="removed" />
                </HlCard>
            </aside>
            <HlCard v-if="post.status === 1" id="discovery-comments"><ContentComments :id="post.id" compact @changed="load(); emit('changed')" /></HlCard>
        </div>
    </section>
</template>
<style scoped>
.feature { max-width: 1044px; margin-inline: auto; text-align: left; min-width: 0; overflow-wrap: anywhere; }
.return-link, .author a, .tags a { display: inline-flex; align-items: center; min-height: 44px; }
.return-link { margin-bottom: var(--hl-space-2); font-weight: 500; }
.canvas, .story, .author { display: grid; gap: var(--hl-space-4); min-width: 0; align-items: start; }
.story h1 { margin: 0; font-size: 24px; font-weight: 600; line-height: 1.4; }
.story .hl-chip { white-space: normal; }
.row, .gallery-nav { display: flex; flex-wrap: wrap; align-items: center; gap: var(--hl-space-2); }
.gallery { position: relative; }
.gallery :deep(img) { object-fit: contain; }
.gallery-nav { margin-top: var(--hl-space-2); justify-content: center; }
.gallery-nav button { min-width: 44px; }
.emblem { display: flex; align-items: center; gap: 12px; color: var(--hl-ink-2); }
.emblem strong { display: grid; place-items: center; width: 40px; height: 40px; background: var(--hl-surface-sunken); border-radius: var(--hl-radius-md); font-size: 18px; }
.story-text { white-space: pre-wrap; font-size: 16px; line-height: 1.75; min-width: 0; }
.story-text :deep(img) { max-width: 100%; }
.actions { border-top: var(--hl-card-border); padding-top: 8px; font-size: 13px; }
.actions button[aria-pressed=true] { color: var(--hl-accent-text); }
.actions button { padding-inline: 6px; }
.story-text :deep(pre) { white-space: pre-wrap; }
.stats, .author time { color: var(--hl-ink-3); font-size: var(--hl-text-sm); }
#discovery-comments { scroll-margin-top: calc(var(--hl-dock-height) + var(--hl-space-3)); }
@media (max-width: 1023.98px) { .feature { max-width: 760px; } }
@media (min-width: 1024px) {
    .canvas { grid-template-columns: minmax(0, 1fr) 300px; column-gap: 24px; }
    .canvas aside { grid-column: 2; grid-row: 1 / span 2; position: sticky; top: calc(var(--hl-dock-height) + var(--hl-space-4)); }
    #discovery-comments { grid-column: 1; }
}
</style>
