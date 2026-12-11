<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { HlAvatar, HlButton, HlCard, HlChip, HlConfirm, HlIcon, LINE_MAP, toast, type LineKey } from '@/design'
import { contentApi, dateText, plainText, type MeshPost } from '../api'
import { requireSession, authDialog } from '../session'
import ContentComments from './ContentComments.vue'
import ReportAction from './ReportAction.vue'

const props = defineProps<{ post: MeshPost; detail?: boolean }>()
const emit = defineEmits<{ open: [id: string, el: HTMLElement]; changed: [] }>()
const router = useRouter()
const card = ref<InstanceType<typeof HlCard>>()
const commentsOpen = ref(false)
const expanded = ref(false)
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
const ding = ref<Action>()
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
function open() { if (card.value) emit('open', props.post.id, card.value.$el) }
async function action(kind: Action) {
    if (busy.value || !requireSession()) return
    const previous = overrides.value[kind]
    const next = !enabled(kind)
    const id = props.post.id
    overrides.value[kind] = next
    busy.value = kind
    ding.value = kind
    if (/Android/i.test(navigator.userAgent)) navigator.vibrate?.(8)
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
    <HlCard ref="card" :line="postLine" :variant="detail ? 'default' : 'bubble'" :interactive="!detail" class="speech">
        <header class="byline">
            <HlChip :line="postLine" variant="minibus">{{ LINE_MAP[postLine].label }}</HlChip>
            <RouterLink v-if="post.authorId" :to="'/u/' + post.authorId" class="author">
                <HlAvatar :src="post.authorAvatar" :name="post.authorName" :size="24" />{{ post.authorName }}
            </RouterLink>
            <span v-else class="author"><HlAvatar :src="post.authorAvatar" :name="post.authorName" :size="24" />{{ post.authorName }}</span>
            <time :datetime="post.createdAt">{{ dateText(post.createdAt) }}</time>
            <template v-if="detail">
                <RouterLink v-if="post.own && post.status !== 2" :to="'/edit/' + post.id">编辑</RouterLink>
                <HlButton v-if="post.own" size="sm" variant="ghost" @click="confirming = true">删除</HlButton>
                <ReportAction v-else :id="post.id" />
            </template>
        </header>
        <h2 class="hl-display"><template v-if="detail">{{ post.title }}</template><button v-else class="text-hit" @click="open">{{ post.title }}</button></h2>
        <HlButton v-if="post.locked" variant="sun" size="sm" @click="authDialog = 'login'">登录后查看完整内容与回答</HlButton>
        <div v-else-if="detail" class="rich-content" v-html="post.content"></div>
        <template v-else>
            <button v-if="excerpt" class="text-hit excerpt" @click="open">{{ expanded ? excerpt : excerpt.slice(0, 160) }}</button>
            <HlButton v-if="excerpt.length > 160" size="sm" variant="ghost" @click="expanded = !expanded">{{ expanded ? '收起' : '展开' }}</HlButton>
            <div v-if="post.images?.length" class="thumbs">
                <button v-for="url in post.images.slice(0, 3)" :key="url" class="text-hit" @click="open"><img :src="url" alt="帖子图片" loading="lazy" /></button>
            </div>
        </template>
        <div v-if="post.tags?.length" class="stickers">
            <RouterLink v-for="tag in post.tags" :key="tag" :to="'/tag/' + encodeURIComponent(tag)">
                <HlChip :line="postLine" variant="soft" interactive>#{{ tag }}</HlChip>
            </RouterLink>
        </div>
        <footer class="interactions">
            <HlButton v-for="k in visibleActions" :key="k" size="sm" :aria-pressed="enabled(k)" :disabled="!!busy"
                :variant="enabled(k) ? (k === 'same' ? 'sun' : 'line') : 'ghost'" :class="{ 'hl-anim-ding': ding === k }"
                @animationend="ding = undefined" @click="action(k)">
                <HlIcon :name="actions[k].icon" :size="16" />{{ k === 'watch' && enabled(k) ? '已蹲帖' : actions[k].label }} {{ count(k) }}
            </HlButton>
            <HlButton size="sm" variant="ghost" :aria-expanded="commentsOpen" @click="commentsOpen = !commentsOpen">
                <HlIcon name="chat" :size="16" />评论 {{ post.commentCount || 0 }}
            </HlButton>
            <HlButton size="sm" variant="ghost" @click="share"><HlIcon name="share" :size="16" />转发</HlButton>
        </footer>
        <ContentComments v-if="commentsOpen" :id="post.id" inline @changed="emit('changed')" />
        <HlConfirm v-if="confirming" :open="confirming" title="删除帖子" message="删除这条内容？" confirm-label="删除" danger
            :loading="deleting" @confirm="remove" @cancel="confirming = false" />
    </HlCard>
</template>
<style scoped>
.speech { display: grid; gap: var(--hl-space-2); min-width: 0; overflow-wrap: anywhere; border: var(--hl-sticker-border); box-shadow: var(--hl-shadow-pop-sm); }
.speech > .hl-btn { justify-self: start; }
.byline, .author, .stickers, .interactions { display: flex; align-items: center; gap: var(--hl-space-2); flex-wrap: wrap; }
.byline { font-size: var(--hl-text-sm); }
.byline time { margin-inline-start: auto; color: var(--hl-ink-3); font-size: var(--hl-text-xs); }
.speech h2 { margin: 0; font-size: var(--hl-text-xl); }
.text-hit { display: block; background: none; padding: 0; border: 0; text-align: start; font: inherit; overflow-wrap: anywhere; cursor: pointer; }
.excerpt { font-size: var(--hl-text-md); color: var(--hl-ink-2); }
.thumbs { display: grid; gap: var(--hl-space-2); grid-template-columns: repeat(3, minmax(0, 1fr)); }
.thumbs img { display: block; width: 100%; aspect-ratio: 4/3; object-fit: cover; border-radius: var(--hl-radius-sm); }
.interactions { gap: var(--hl-space-1); }
.interactions button { padding-inline: var(--hl-space-2); }
@media (max-width: 1023.98px) {
    .text-hit, .byline a, .stickers a { min-height: 44px; min-width: 44px; }
    .byline a, .stickers a { display: inline-flex; align-items: center; }
}
</style>
