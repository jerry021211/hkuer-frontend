<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HlButton, HlIcon, HlConfirm, HlSkeleton, HlState } from '@/design'
import { authDialog } from '../session'
import { countdown, hkTime, phaseLabel, registrationLabel } from '../activity'
import { useActivityRegistration } from '../useActivityRegistration'
import ActivityPoster from '../components/ActivityPoster.vue'

const route = useRoute(), router = useRouter()
// HlAppShell keys each route by path, so navigation always gets a fresh account and request scope.
const { activity, mine, phase, action, now, error, loading, busy, checking, confirming, pending,
    warning, message, canRetry, submit, refresh } = useActivityRegistration(String(route.params.id))
const cancelled = computed(() => phase.value === 'CANCELLED' || mine.value?.activityCancelled)
const confirmed = computed(() => mine.value?.status === 'CONFIRMED' && !cancelled.value)
const remaining = computed(() => activity.value ? Math.max(0, activity.value.capacity - activity.value.confirmedCount) : 0)
const untilOpen = computed(() => activity.value ? countdown(Date.parse(activity.value.opensAt) - now.value) : '')
const mayExit = computed(() => !!activity.value && Date.parse(activity.value.closesAt) > now.value)

const status = computed(() => {
    if (cancelled.value) return '活动已取消'
    if (pending.value) return busy.value ? '正在提交' : '结果确认中'
    if (confirmed.value) return '已报名'
    if (activity.value?.status === 'STOPPED' && phase.value === 'CLOSED') return '提前停报'
    return phaseLabel[phase.value]
})

const button = computed(() => {
    if (cancelled.value) return ''
    if (pending.value) return canRetry.value ? '重试原操作' : '查询结果'
    if (warning.value) return '刷新状态'
    switch (action.value) {
        case 'login': return '登录查看资格'
        case 'verify': return '去认证港大邮箱'
        case 'refresh': return '刷新名额'
        case 'register': return mine.value?.status === 'CANCELLED' ? '重新报名' : '立即报名'
        case 'cancel': return mayExit.value ? '取消报名' : ''
        default: return ''
    }
})

function act() {
    if (pending.value) return canRetry.value ? submit() : refresh()
    if (warning.value) return refresh()
    switch (action.value) {
        case 'login': authDialog.value = 'login'; break
        case 'verify': return router.push('/profile/info')
        case 'refresh': return refresh()
        case 'cancel': confirming.value = true; break
        case 'register': return submit()
    }
}
function confirmExit() {
    confirming.value = false
    if (!pending.value && action.value === 'cancel' && mayExit.value) void submit()
}
</script>

<template>
    <div class="detail">
        <nav>
            <RouterLink to="/activities"><HlIcon name="arrow" :size="16" />校园活动</RouterLink>
            <RouterLink to="/me/activities">我的活动<HlIcon name="chevronRight" :size="16" /></RouterLink>
        </nav>
        <HlState v-if="error" kind="error" title="无法查看活动" :description="error" action-label="重新加载" @action="refresh" />
        <HlSkeleton v-else-if="!activity" height="400px" />
        <div v-else class="layout">
            <header>
                <ActivityPoster :activity="activity" />
                <div class="summary">
                    <h1 class="hl-display">{{ activity.title }}</h1>
                    <p><HlIcon name="users" />{{ activity.organizer }}</p>
                    <p><HlIcon name="clock" />{{ hkTime(activity.startsAt, activity.endsAt) }}（香港时间）</p>
                    <p><HlIcon name="mapPin" />{{ activity.location }}</p>
                </div>
            </header>
            <aside>
                <div class="between">
                    <h2>活动报名</h2>
                    <HlButton variant="ghost" size="sm" :loading="loading || checking" :disabled="busy" @click="refresh">
                        <HlIcon name="refresh" :size="15" />刷新
                    </HlButton>
                </div>
                <p v-if="cancelled" class="notice">主办方已取消整场活动，原报名不再有效。</p>
                <template v-else>
                    <div v-if="confirmed && !pending" class="ticket">
                        <strong><HlIcon name="checkCircle" />{{ registrationLabel(activity, mine) }}</strong>
                        <span>报名编号 {{ mine?.registrationId }}</span>
                        <span v-if="mine?.confirmedAt">报名时间 {{ hkTime(mine.confirmedAt) }}</span>
                    </div>
                    <p v-else-if="mine?.status === 'CANCELLED' && !pending" class="notice">
                        你已退出活动<span v-if="mine.cancelledAt"> · {{ hkTime(mine.cancelledAt) }}</span>
                    </p>
                    <div v-if="phase === 'UPCOMING'" class="countdown">
                        距报名开始 <strong class="hl-numeric">{{ untilOpen }}</strong>
                    </div>
                    <div v-if="phase === 'OPEN' || phase === 'FULL'" class="quota">
                        <span>剩余名额 <b>{{ remaining }}</b> / {{ activity.capacity }}</span>
                        <progress :max="activity.capacity" :value="remaining" aria-label="剩余名额" />
                    </div>
                    <p v-if="activity.status === 'STOPPED'" class="notice">主办方已提前停报，已有报名仍有效。</p>
                    <p v-if="!confirmed && phase === 'FULL'">有人退出后可能会有空位，可稍后刷新。</p>
                    <p v-if="!confirmed && mine?.reason === 'MUTED'">禁言期间暂不能报名。</p>
                    <p v-if="!confirmed && mine?.reason === 'HKU_REQUIRED'">请先在个人中心完成港大邮箱认证。</p>
                </template>
                <p v-if="!confirmed && mine?.registrationId">原报名编号 {{ mine.registrationId }}</p>
                <dl>
                    <dt>报名条件</dt><dd>{{ activity.eligibility === 'HKU' ? '已认证港大邮箱' : '已登录' }}</dd>
                    <dt>开放时间</dt><dd>{{ hkTime(activity.opensAt) }}</dd>
                    <dt>截止时间</dt><dd>{{ hkTime(activity.closesAt) }}</dd>
                    <dt>名额上限</dt><dd>{{ activity.capacity }} 人</dd>
                </dl>
                <p v-if="pending && !busy && !cancelled" role="status" class="notice">
                    {{ pending.action === 'cancel' ? '取消报名' : '报名' }}结果尚未确认。可刷新查询，重试将沿用原请求。
                </p>
                <p v-if="warning" role="alert" class="warning">{{ warning }}</p>
                <p v-if="message && !cancelled" role="status">{{ message }}</p>
                <div class="actions">
                    <div>
                        <strong :class="{ accent: confirmed || phase === 'OPEN' }">{{ status }}</strong>
                        <small v-if="phase === 'UPCOMING' && !cancelled">{{ untilOpen }}</small>
                        <small v-else-if="pending && !busy">正在核对原请求</small>
                        <small v-else-if="!confirmed && phase === 'OPEN' && !cancelled">剩余 {{ remaining }} 个名额</small>
                    </div>
                    <HlButton v-if="button" :variant="confirmed && !pending ? 'secondary' : 'primary'" size="lg"
                        :loading="busy || checking || (loading && !!pending)" @click="act">{{ button }}</HlButton>
                </div>
            </aside>
            <article>
                <h2>活动介绍</h2>
                <p>{{ activity.description }}</p>
                <h2>报名须知</h2>
                <ul>
                    <li>活动免费，每个账号限一个名额。剩余名额仅供参考，报名结果以系统确认为准。</li>
                    <li>报名截止前可取消，退出后不保留名额。仍在开放且有空位时可以重新报名。</li>
                    <li>提前停报后可以在原截止前退出，但不能重新报名。所有时间均为香港时间。</li>
                </ul>
            </article>
        </div>
        <HlConfirm :open="confirming" title="确认取消报名？" confirm-label="确认退出" cancel-label="保留名额" danger
            :message="activity?.status === 'STOPPED' ? '报名已停止，退出后无法重新报名。' : '退出后名额会立即释放，再次报名需有剩余名额。'"
            @cancel="confirming = false" @confirm="confirmExit" />
    </div>
</template>

<style scoped>
.detail { max-width: 1080px; margin: 0 auto; overflow-wrap: anywhere; text-align: left; }
nav, .between, .actions, .countdown { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
nav { margin: 4px 0 16px; }
nav a, .ticket strong { display: inline-flex; gap: 6px; align-items: center; color: var(--hl-accent-text); font-weight: 600; font-size: 14px; }
.layout { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 18px; align-items: start; }
header, aside, article { min-width: 0; background: var(--hl-surface); border: var(--hl-card-border); border-radius: var(--hl-radius-tile); }
header { overflow: hidden; }
aside, article, .summary { padding: 24px; }
h1, h2, p, dl, dd, ul { margin: 0; }
h1 { font-size: var(--hl-text-4xl); line-height: 1.35; margin-bottom: 18px; }
h2 { font-size: var(--hl-text-lg); }
.summary p { display: flex; align-items: flex-start; gap: 10px; color: var(--hl-ink-2); margin-top: 10px; }
.summary p:nth-of-type(2), .ticket span, dd { word-break: keep-all; text-wrap: balance; }
.summary p svg { flex: none; margin-top: 3px; color: var(--hl-accent-text); }
aside { display: grid; gap: 16px; grid-column: 2; grid-row: 1 / span 2; position: sticky; top: calc(var(--hl-dock-height) + 16px); }
aside p, dl, .quota, .countdown { color: var(--hl-ink-2); font-size: var(--hl-text-sm); }
.ticket, .notice { padding: 14px; border-radius: var(--hl-radius-md); background: var(--hl-surface-sunken); }
.ticket { display: grid; gap: 4px; color: var(--hl-accent-text); background: var(--hl-accent-soft); font-size: 13px; }
.ticket strong { font-size: 17px; }
.countdown strong, .quota b { color: var(--hl-accent-text); font-size: 20px; }
progress { display: block; width: 100%; height: 6px; margin-top: 6px; accent-color: var(--hl-accent); }
dl { display: grid; grid-template-columns: auto 1fr; gap: 10px; }
dd { color: var(--hl-ink); }
.actions { border-top: var(--hl-card-border); padding-top: 16px; }
.actions small { display: none; }
.accent { color: var(--hl-accent-text); }
.warning { color: var(--hl-danger-text); }
article p, ul { margin-top: 14px; color: var(--hl-ink-2); line-height: 1.85; }
article p { white-space: pre-wrap; margin-bottom: 24px; }
ul { padding-left: 20px; font-size: 14px; }
@media (max-width: 1023.98px) {
    .detail { padding-bottom: 76px; }
    .layout { grid-template-columns: minmax(0, 1fr); gap: 12px; }
    aside { grid-area: auto; position: static; }
    aside, article, .summary { padding: 16px; }
    .summary p { font-size: 14px; gap: 8px; }
    .summary p:nth-of-type(2) { font-size: 13px; }
    h1 { font-size: var(--hl-text-3xl); }
    .actions {
        position: fixed; inset: auto 0 calc(var(--hl-tabbar-height) + env(safe-area-inset-bottom, 0px)) 0;
        z-index: calc(var(--hl-z-dock) - 1); background: var(--hl-surface); padding: 10px 16px; min-height: 64px;
    }
    .actions small { display: block; color: var(--hl-ink-2); font-variant-numeric: tabular-nums; }
}
</style>
