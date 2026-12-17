<script setup lang="ts">
import { ref } from 'vue'
import {
    LINES,
    currentTheme,
    toggleTheme,
    toast,
    HlButton,
    HlChip,
    HlSegmented,
    HlField,
    HlInput,
    HlTextarea,
    HlSelect,
    HlSwitch,
    HlCheckbox,
    HlSheet,
    HlConfirm,
    HlAvatar,
    HlBadge,
    HlCounter,
    HlCard,
    HlTicket,
    HlStars,
    HlSkeleton,
    HlState,
    HlIcon
} from '../index'

const activeSeg = ref('qa')
const sampleText = ref('')
const sampleArea = ref('')
const sampleSelect = ref('ug')
const sampleSwitch = ref(true)
const sampleCheck = ref(true)
const sampleStars = ref(4)
const sheetOpen = ref(false)
const confirmOpen = ref(false)
const pulseQuestions = ref(1284)
const pulseAnswers = ref(3906)
</script>

<template>
    <div class="hl-gallery">
        <section class="hl-gallery__hero">
            <div>
                <h1 class="hl-display hl-gallery__title">HKUmesh · Campus Calm</h1>
                <p class="hl-gallery__sub">浅色与深色模式下的社区组件预览</p>
            </div>
            <div class="hl-gallery__actions">
                <HlButton variant="primary" @click="toggleTheme()">
                    <HlIcon :name="currentTheme === 'dark' ? 'sun' : 'moon'" :size="16" />
                    切换 {{ currentTheme === 'dark' ? '浅色模式' : '深色模式' }}
                </HlButton>
                <HlButton variant="secondary" @click="toast.success('操作成功')">显示提示</HlButton>
                <HlButton variant="secondary" @click="sheetOpen = true">打开弹窗</HlButton>
                <HlButton variant="danger" @click="confirmOpen = true">删除确认</HlButton>
            </div>
        </section>

        <section class="hl-gallery__section">
            <h2 class="hl-gallery__h2">1. 版块与标签</h2>
            <div class="hl-gallery__lines">
                <HlCard v-for="line in LINES" :key="line.key" :line="line.key">
                    <div class="hl-gallery__line-row">
                        <HlChip :line="line.key" variant="minibus">{{ line.label }}</HlChip>
                        <HlIcon :name="line.icon" :size="20" />
                    </div>
                    <strong class="hl-gallery__line-name">{{ line.label }}</strong>
                    <small>{{ line.tagline }}</small>
                </HlCard>
            </div>
        </section>

        <section class="hl-gallery__section">
            <h2 class="hl-gallery__h2">2. 按钮、分段切换与筛选标签</h2>
            <div class="hl-gallery__row">
                <HlButton variant="primary">Primary 主按钮</HlButton>
                <HlButton variant="secondary">同问 28</HlButton>
                <HlButton variant="secondary">Secondary 次按钮</HlButton>
                <HlButton variant="ghost">Ghost</HlButton>
                <HlButton variant="danger">删除</HlButton>
            </div>
            <div class="hl-gallery__row">
                <HlSegmented
                    v-model="activeSeg"
                    :options="LINES.map((l) => ({ value: l.key, label: l.label, line: l.key }))"
                />
            </div>
            <div class="hl-gallery__row">
                <HlChip line="qa" interactive>#选课</HlChip>
                <HlChip line="job" active interactive>#内推</HlChip>
                <HlChip line="life" variant="soft" interactive>#美食</HlChip>
                <HlChip variant="sun" interactive>热门</HlChip>
                <HlBadge :count="3" />
                <HlBadge :count="120" />
                <HlAvatar name="Alex Chen" :size="40" verified />
            </div>
        </section>

        <section class="hl-gallery__section">
            <h2 class="hl-gallery__h2">3. 统计与内容卡片</h2>
            <div class="hl-gallery__cards">
                <HlCard line="course">
                    <span class="hl-mono">社区统计</span>
                    <div class="hl-gallery__pulse-nums">
                        <div>
                            <strong class="hl-display hl-gallery__big"><HlCounter :value="pulseQuestions" /></strong>
                            <span>问答</span>
                        </div>
                        <div>
                            <strong class="hl-display hl-gallery__big"><HlCounter :value="pulseAnswers" /></strong>
                            <span>回答</span>
                        </div>
                    </div>
                    <HlButton size="sm" variant="secondary" @click="pulseQuestions += 7; pulseAnswers += 19">
                        更新统计
                    </HlButton>
                </HlCard>

                <HlCard line="qa" interactive>
                    <HlChip line="qa" variant="minibus">问答</HlChip>
                    <h3 class="hl-gallery__card-title">COMP3297 期末是 open book 吗？</h3>
                    <p class="hl-gallery__card-copy">想请教上过这门课的同学，平时 workload 和期末开卷重点怎么分配时间？</p>
                    <div class="hl-gallery__row">
                        <HlChip variant="sun">同问 28</HlChip>
                        <span class="hl-mono hl-gallery__meta">12 回答</span>
                    </div>
                </HlCard>

                <HlTicket line="market" interactive>
                    <HlChip line="market" variant="minibus">二手</HlChip>
                    <h3 class="hl-gallery__card-title">Sony WH-1000XM4 降噪耳机</h3>
                    <p class="hl-gallery__card-copy">95 新，港大本部/香港大学站面交，附原装收纳盒。</p>
                    <template #stub>
                        <span class="hl-mono hl-gallery__price">HK$650</span>
                        <HlChip variant="sun">可议价</HlChip>
                    </template>
                </HlTicket>

                <HlCard line="rental" interactive>
                    <HlChip line="rental" variant="minibus">租房</HlChip>
                    <h3 class="hl-gallery__card-title">坚尼地城两房招室友 · 近港铁</h3>
                    <p class="hl-gallery__card-copy">作息规律不抽烟，5 月起租，拎包入住。</p>
                    <div class="hl-gallery__row">
                        <span class="hl-mono hl-gallery__price">HK$14,500/月</span>
                        <HlChip line="rental" active>87% 契合</HlChip>
                    </div>
                </HlCard>
            </div>
        </section>

        <section class="hl-gallery__section">
            <h2 class="hl-gallery__h2">4. 表单控件、星级、骨架与空态</h2>
            <div class="hl-gallery__forms">
                <HlField label="标题" required counter="12/60" hint="简洁明确的问题更容易获得回复">
                    <HlInput v-model="sampleText" placeholder="输入标题…" />
                </HlField>
                <HlField label="学位层级">
                    <HlSelect
                        v-model="sampleSelect"
                        :options="[
                            { value: 'ug', label: '本科生 UG' },
                            { value: 'pg', label: '研究生 PG' }
                        ]"
                    />
                </HlField>
                <HlField label="详细内容">
                    <HlTextarea v-model="sampleArea" placeholder="写下你的想法…" :rows="3" />
                </HlField>
                <div class="hl-gallery__row">
                    <HlSwitch v-model="sampleSwitch" label="匿名发布" />
                    <HlCheckbox v-model="sampleCheck" label="可议价" />
                    <HlStars v-model="sampleStars" interactive :size="20" />
                </div>
                <div class="hl-gallery__skel">
                    <HlSkeleton height="22px" width="60%" />
                    <HlSkeleton height="14px" width="90%" />
                </div>
                <HlState kind="empty" action-label="发布内容" @action="toast.info('已选择发布内容')" />
            </div>
        </section>

        <HlSheet :open="sheetOpen" title="弹窗示例" @close="sheetOpen = false">
            <p>桌面端居中弹出，移动端（&lt;1024px）自动变为贴底圆角抽屉，支持 Esc 与遮罩点击关闭。</p>
            <template #footer>
                <HlButton variant="secondary" @click="sheetOpen = false">关闭</HlButton>
                <HlButton variant="primary" @click="sheetOpen = false; toast.success('已确认')">确认</HlButton>
            </template>
        </HlSheet>

        <HlConfirm
            :open="confirmOpen"
            title="确认删除这条动态？"
            message="删除后不可恢复，关联的评论与互动记录也将同步清理。"
            confirm-label="确认删除"
            danger
            @cancel="confirmOpen = false"
            @confirm="confirmOpen = false; toast.success('已模拟删除')"
        />
    </div>
</template>

<style scoped>
.hl-gallery {
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 28px;
}

.hl-gallery__hero {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 24px;
    border-radius: var(--hl-radius-tile);
    border: var(--hl-card-border);
    background: var(--hl-surface);
}

.hl-gallery__title {
    margin: 10px 0 6px;
    font-size: var(--hl-text-3xl);
}

.hl-gallery__sub {
    margin: 0;
    color: var(--hl-ink-2);
}

.hl-gallery__actions,
.hl-gallery__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
}

.hl-gallery__section {
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.hl-gallery__h2 {
    margin: 0;
    font-size: var(--hl-text-xl);
    font-weight: 600;
}

.hl-gallery__lines {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
    gap: 14px;
}

.hl-gallery__line-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
}

.hl-gallery__line-name {
    display: block;
    font-size: var(--hl-text-lg);
    font-weight: 600;
    margin-bottom: 4px;
}

.hl-gallery__cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
    gap: 16px;
}

.hl-gallery__pulse-nums {
    display: flex;
    gap: 24px;
    margin: 14px 0;
}

.hl-gallery__big {
    display: block;
    font-size: 24px;
}

.hl-gallery__card-title {
    margin: 10px 0 6px;
    font-size: var(--hl-text-lg);
    font-weight: 600;
}

.hl-gallery__card-copy {
    margin: 0 0 12px;
    font-size: var(--hl-text-sm);
    color: var(--hl-ink-2);
}

.hl-gallery__meta {
    font-size: var(--hl-text-xs);
    font-weight: 600;
    color: var(--hl-ink-3);
}

.hl-gallery__price {
    font-size: var(--hl-text-lg);
    font-weight: 600;
}

.hl-gallery__forms {
    display: flex;
    flex-direction: column;
    gap: 14px;
    max-width: 640px;
}

.hl-gallery__skel {
    display: flex;
    flex-direction: column;
    gap: 8px;
}
</style>
