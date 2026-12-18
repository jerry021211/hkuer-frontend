<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { HlAvatar, HlButton, HlChip, HlConfirm, HlIcon, LINE_MAP, toast, type LineKey } from '@/design'
import { contentApi, dateText, plainText, type MeshPost } from '../api'
import { sanitizeHtml } from '@/utils/sanitize'
import { requireSession, authDialog } from '../session'
import ContentComments from './ContentComments.vue'
import ReportAction from './ReportAction.vue'

const props = defineProps<{ post: MeshPost; detail?: boolean }>()
const emit = defineEmits<{ open: [id: string, el: HTMLElement]; changed: [] }>()
const router = useRouter()
const card = ref<HTMLElement>()
const commentsOpen = ref(false)
const confirming = ref(false)
const deleting = ref(false)
const postLine = computed(() => (props.post.kind in LINE_MAP ? props.post.kind : 'qa') as LineKey)
const excerpt = computed(() => plainText(props.post.content))
const actions = {
    same: { field: 'same', count: 'sameCount', icon: 'pin', label: '同问' },
    like: { field: 'liked', count: 'likeCount', icon: 'heart', label: '赞' },
    favorite: { field: 'favorited', count: 'favoriteCount', icon: 'bookmark', label: '收藏' },
    watch: { field: 'watching', count: null, icon: 'bell', label: '蹲帖' }
} as const
type Action = keyof typeof actions
const visibleActions = computed(() => (Object.keys(actions) as Action[]).filter(k =>
    (k !== 'same' || postLine.value === 'qa') && (k !== 'watch' || (props.detail && postLine.value === 'qa'))))
const busy = ref<Action>()
const overrides = ref<Partial<Record<Action, boolean>>>({})
watch(() => props.post, () => {
    for (const k of visibleActions.value) {
        if (k !== busy.value) delete overrides.value[k]
    }
})
function enabled(k: Action) { return overrides.value[k] ?? Boolean(props.post[actions[k].field]) }
function count(k: Action) {
    const { count: key, field } = actions[k]
    return key ? Math.max(0, (props.post[key] || 0) + Number(enabled(k)) - Number(Boolean(props.post[field]))) : undefined
}
function open() { if (card.value) emit('open', props.post.id, card.value) }
async function action(kind: Action) {
    if (busy.value || !requireSession()) return
    const previous = overrides.value[kind]
    const next = !enabled(kind)
    const id = props.post.id
    overrides.value[kind] = next
    busy.value = kind
    try {
        if (kind === 'like') await contentApi.like(id, next)
        else if (kind === 'favorite') await contentApi.favorite(id, next)
        else await contentApi.interaction(id, kind, next)
        emit('changed')
    } catch (e) {
        overrides.value[kind] = previous
        toast.error((e as Error).message)
    } finally {
        busy.value = undefined
    }
}
async function remove() {
    if (deleting.value) return
    deleting.value = true
    try {
        await contentApi.remove(props.post.id)
        confirming.value = false
        toast.success('已删除')
        if (props.detail) await router.push(LINE_MAP[postLine.value].route)
        else emit('changed')
    } catch (e) {
        toast.error((e as Error).message)
    } finally { deleting.value = false }
}
async function share() {
    const path = postLine.value === 'qa' ? '/question' : LINE_MAP[postLine.value].route
    const url = new URL(router.resolve(path + '/' + props.post.id).href, location.origin).href
    try {
        await navigator.clipboard.writeText(url)
        toast.success('链接已复制')
    } catch { toast.info(url) }
}
</script>
<template>
    <article ref="card" class="post" :class="{ detail }" :data-line="postLine">
        <header class="byline">
            <HlChip :line="postLine" variant="minibus">{{ LINE_MAP[postLine].label }}</HlChip>
            <span>·</span>
            <component :is="post.authorId ? 'RouterLink' : 'span'" :to="post.authorId ? '/u/' + post.authorId : undefined" class="author">
                <HlAvatar :src="post.authorAvatar" :name="post.authorName" :size="24" />
                <span>{{ post.authorName }}</span>
            </component>
            <span>·</span>
            <time :datetime="post.createdAt">{{ dateText(post.createdAt) }}</time>
            <template v-if="detail">
                <RouterLink v-if="post.own && post.status !== 2" :to="'/edit/' + post.id">编辑</RouterLink>
                <HlButton v-if="post.own" size="sm" variant="ghost" @click="confirming = true">删除</HlButton>
                <ReportAction v-else :id="post.id" />
            </template>
        </header>
        <div class="content">
            <div class="copy">
                <h2 v-if="detail">{{ post.title }}</h2>
                <h2 v-else><button class="title" @click="open">{{ post.title }}</button></h2>
                <HlButton v-if="post.locked" size="sm" @click="authDialog = 'login'">登录后查看完整内容与回答</HlButton>
                <template v-else-if="detail">
                    <div class="rich-content" v-html="sanitizeHtml(post.content)"></div>
                    <div v-if="post.images?.length" class="gallery">
                        <img v-for="url in post.images" :key="url" :src="url" alt="帖子图片" loading="lazy" />
                    </div>
                </template>
                <button v-else-if="excerpt" class="excerpt" @click="open">{{ excerpt }}</button>
                <div v-if="post.tags?.length" class="tags">
                    <RouterLink v-for="tag in (detail ? post.tags : post.tags.slice(0, 3))" :key="tag" :to="'/tag/' + encodeURIComponent(tag)">
                        #{{ tag }}
                    </RouterLink>
                </div>
            </div>
            <button v-if="!detail && !post.locked && post.images?.[0]" class="thumbnail" @click="open">
                <img :src="post.images[0]" alt="帖子图片" loading="lazy" />
            </button>
        </div>
        <footer class="interactions hl-numeric">
            <template v-for="k in visibleActions" :key="k">
                <button v-if="k === 'favorite'" :aria-expanded="commentsOpen" @click="commentsOpen = !commentsOpen">
                    <HlIcon name="chat" :size="15" />评论 {{ post.commentCount || 0 }}
                </button>
                <button :aria-pressed="enabled(k)" :disabled="!!busy" @click="action(k)">
                    <HlIcon :name="actions[k].icon" :size="15" />{{ k === 'watch' && enabled(k) ? '已蹲帖' : actions[k].label }} {{ count(k) }}
                </button>
            </template>
            <button @click="share"><HlIcon name="share" :size="15" />分享</button>
        </footer>
        <ContentComments v-if="commentsOpen" :id="post.id" inline @changed="emit('changed')" />
        <HlConfirm v-if="confirming" :open="confirming" title="删除帖子" message="删除这条内容？" confirm-label="删除" danger
            :loading="deleting" @confirm="remove" @cancel="confirming = false" />
    </article>
</template>

<style scoped>
.post { padding: 16px 20px; text-align: left; overflow-wrap: anywhere; transition: background-color var(--hl-dur-press); }
.post:not(.detail):hover { background: var(--hl-surface-sunken); }
.byline, .author, .tags, .interactions { display: flex; align-items: center; gap: 6px; font-size: var(--hl-text-sm); color: var(--hl-ink-3); }
.byline { margin-bottom: 3px; }
.byline .hl-minibus-tag { height: 20px; }
.author { min-width: 0; }
.author .hl-avatar { width: 20px !important; height: 20px !important; }
.author span:last-child, .tags a { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.byline time { white-space: nowrap; }
.content { display: flex; gap: 16px; }
.copy { flex: 1; min-width: 0; }
h2 { font-size: 16px; font-weight: 600; line-height: 1.45; margin: 0; }
.title, .excerpt, .thumbnail, .interactions button { background: none; border: 0; padding: 0; text-align: left; font: inherit; cursor: pointer; }
.title, .excerpt { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
.excerpt { margin-top: 2px; font-size: 14px; line-height: 1.55; color: var(--hl-ink-2); }
.thumbnail { flex: none; width: 112px; height: 84px; }
.thumbnail img, .gallery img { display: block; width: 100%; aspect-ratio: 4/3; object-fit: cover; border-radius: var(--hl-radius-sm); }
.tags { gap: 12px; line-height: 18px; margin-top: 3px; }
.interactions { gap: 16px; flex-wrap: wrap; }
.interactions button { display: inline-flex; align-items: center; gap: 4px; height: 32px; white-space: nowrap; color: inherit; }
.title:hover, .byline a:hover, .tags a:hover, .interactions button:is(:hover, [aria-pressed="true"], [aria-expanded="true"]) { color: var(--hl-accent-text); }
.detail { background: var(--hl-surface); border: var(--hl-card-border); border-radius: var(--hl-radius-card); }
.detail .byline, .detail .tags { flex-wrap: wrap; }
.detail h2 { margin: 12px 0; font-size: 24px; }
.rich-content { font-size: 16px; line-height: 1.75; }
.rich-content :deep(img) { max-width: 100%; }
.gallery { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 12px 0; }
.detail .interactions { border-top: var(--hl-card-border); padding-top: 8px; margin-top: 16px; }
@media (max-width: 639px) {
    .post { padding: 12px; }
    .byline { gap: 4px; font-size: 12px; }
    .content { gap: 10px; }
    .thumbnail { width: 84px; height: 63px; }
    .interactions { gap: 0 8px; justify-content: space-between; font-size: 12px; }
    .interactions button { gap: 2px; }
}
</style>
