<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { contentApi, type MeshPost } from '@/mesh/api'
import { courses, type Course } from '@/mesh/course-api'
import { currentTheme, toggleTheme } from '../theme'
import { LINE_MAP, type LineKey } from '../lines'
import HlSheet from '../components/HlSheet.vue'
import HlInput from '../components/HlInput.vue'
import HlIcon from '../components/HlIcon.vue'
import HlChip from '../components/HlChip.vue'

const props = defineProps<{
    open: boolean
}>()

const emit = defineEmits<{
    close: []
    openCreate: []
}>()

const router = useRouter()
const query = ref('')
const loading = ref(false)
const courseHits = ref<Course[]>([])
const postHits = ref<MeshPost[]>([])

let debounceTimer: ReturnType<typeof setTimeout> | null = null
let requestSeq = 0

const resolvePostRoute = (post: MeshPost): string => {
    if (post.kind === 'job') return `/jobs/${post.id}`
    if (post.kind === 'life') return `/life/${post.id}`
    if (post.kind === 'market') return `/marketplace/${post.id}`
    if (post.kind === 'rental') return `/rental/${post.id}`
    return `/question/${post.id}`
}

const runSearch = async (term: string) => {
    const cleaned = term.trim()
    const seq = ++requestSeq
    if (!cleaned) {
        courseHits.value = []
        postHits.value = []
        loading.value = false
        return
    }
    loading.value = true
    try {
        const [coursePage, postPage] = await Promise.all([
            courses.list({ keyword: cleaned, current: 1, size: 5 }).catch(() => ({ records: [] as Course[] })),
            contentApi.list({ keyword: cleaned, current: 1, size: 5 }).catch(() => ({ records: [] as MeshPost[] }))
        ])
        if (seq !== requestSeq) return
        courseHits.value = coursePage.records || []
        postHits.value = postPage.records || []
    } finally {
        if (seq === requestSeq) {
            loading.value = false
        }
    }
}

watch(query, (value) => {
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
        void runSearch(value)
    }, 250)
})

watch(
    () => props.open,
    (isOpen) => {
        if (!isOpen) {
            query.value = ''
            courseHits.value = []
            postHits.value = []
        }
    }
)

const goTo = (path: string) => {
    emit('close')
    void router.push(path)
}

const submitFullSearch = () => {
    const cleaned = query.value.trim()
    goTo(cleaned ? `/search?q=${encodeURIComponent(cleaned)}` : '/search')
}

onBeforeUnmount(() => {
    if (debounceTimer) clearTimeout(debounceTimer)
})
</script>

<template>
    <HlSheet :open="props.open" title="⌘K 线路速查" max-width="580px" @close="emit('close')">
        <div class="hl-palette">
            <HlInput
                v-model="query"
                placeholder="搜课程代码、问答、内推、二手、租房…"
                @keydown="($event.key === 'Enter') && submitFullSearch()"
            >
                <template #prefix>
                    <HlIcon name="search" :size="16" />
                </template>
            </HlInput>

            <div v-if="!query.trim()" class="hl-palette__section">
                <p class="hl-palette__heading">快捷发车</p>
                <div class="hl-palette__shortcuts">
                    <button type="button" class="hl-palette__row" @click="goTo('/courses/pk')">
                        <HlChip line="course" variant="minibus">PK</HlChip>
                        <span>进入选课 PK 擂台</span>
                    </button>
                    <button
                        type="button"
                        class="hl-palette__row"
                        @click="emit('close'); emit('openCreate')"
                    >
                        <HlChip line="market" variant="minibus">发布</HlChip>
                        <span>发一条新提问 / 二手 / 租房</span>
                    </button>
                    <button type="button" class="hl-palette__row" @click="toggleTheme()">
                        <HlChip variant="sun">{{ currentTheme === 'dark' ? '浅色' : '霓虹' }}</HlChip>
                        <span>切换 {{ currentTheme === 'dark' ? 'Sunlit Campus 浅色' : 'Neon Campus 深色' }}</span>
                    </button>
                </div>
            </div>

            <div v-else class="hl-palette__results">
                <p v-if="loading" class="hl-palette__status">正在沿各条线路检索…</p>

                <div v-if="courseHits.length" class="hl-palette__section">
                    <p class="hl-palette__heading">课程</p>
                    <button
                        v-for="course in courseHits"
                        :key="course.id"
                        type="button"
                        class="hl-palette__row"
                        @click="goTo(`/courses/${course.id}`)"
                    >
                        <span class="hl-mono hl-palette__code">{{ course.code }}</span>
                        <span class="hl-palette__text">{{ course.name }}</span>
                    </button>
                </div>

                <div v-if="postHits.length" class="hl-palette__section">
                    <p class="hl-palette__heading">社区动态</p>
                    <button
                        v-for="post in postHits"
                        :key="post.id"
                        type="button"
                        class="hl-palette__row"
                        @click="goTo(resolvePostRoute(post))"
                    >
                        <HlChip :line="(post.kind in LINE_MAP ? post.kind : 'qa') as LineKey" variant="minibus">
                            {{ LINE_MAP[(post.kind in LINE_MAP ? post.kind : 'qa') as LineKey].label }}
                        </HlChip>
                        <span class="hl-palette__text">{{ post.title || post.content }}</span>
                    </button>
                </div>

                <p v-if="!loading && !courseHits.length && !postHits.length" class="hl-palette__status">
                    没有直接命中，按 Enter 前往完整搜索页查看全部结果。
                </p>

                <button type="button" class="hl-palette__more" @click="submitFullSearch">
                    查看「{{ query.trim() }}」的全部搜索结果 →
                </button>
            </div>
        </div>
    </HlSheet>
</template>

<style scoped>
.hl-palette {
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.hl-palette__section {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.hl-palette__heading {
    margin: 0;
    font-size: var(--hl-text-xs);
    font-weight: 800;
    color: var(--hl-ink-3);
    text-transform: uppercase;
    letter-spacing: 0.05em;
}

.hl-palette__shortcuts,
.hl-palette__results {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.hl-palette__row {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 10px 12px;
    border-radius: var(--hl-radius-md);
    border: 1.5px solid var(--hl-stroke);
    background: var(--hl-surface);
    color: var(--hl-ink);
    font-size: var(--hl-text-sm);
    font-weight: 700;
    text-align: left;
    cursor: pointer;
}

.hl-palette__row:hover {
    border-color: var(--hl-ink);
    background: var(--hl-surface-sunken);
}

.hl-palette__code {
    font-size: var(--hl-text-xs);
    font-weight: 800;
    padding: 2px 8px;
    border-radius: var(--hl-radius-pill);
    background: var(--hl-course-soft);
    color: var(--hl-course-text);
}

.hl-palette__text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.hl-palette__status {
    margin: 4px 0;
    font-size: var(--hl-text-sm);
    color: var(--hl-ink-2);
}

.hl-palette__more {
    align-self: flex-start;
    padding: 6px 12px;
    border: 0;
    border-radius: var(--hl-radius-pill);
    background: var(--hl-line-soft);
    color: var(--hl-line-text);
    font-size: var(--hl-text-sm);
    font-weight: 800;
    cursor: pointer;
}
</style>
