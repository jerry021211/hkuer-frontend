<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HlButton, HlCounter, HlIcon, HlTicket } from '@/design'

const route = useRoute(), router = useRouter()
const orderId = computed(() => String(route.query.orderId || '未知订单号'))
const amount = computed(() => {
    const number = Number(route.query.amount)
    return Number.isFinite(number) ? number.toFixed(2) : '—'
})
const payTime = computed(() => {
    const time = route.query.payTime ? new Date(String(route.query.payTime)) : new Date()
    return Number.isNaN(time.getTime()) ? '—' : time.toLocaleString('zh-CN')
})
const countdown = ref(5)
let timer: ReturnType<typeof setInterval>
function goHome() {
    clearInterval(timer)
    void router.replace('/home')
}
onMounted(() => {
    timer = setInterval(() => {
        if (--countdown.value <= 0) goHome()
    }, 1000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
    <main class="hl-app receipt-page">
        <HlTicket line="qa" class="receipt">
            <header><HlIcon name="check" :size="36" /><h1 class="hl-display">支付成功</h1></header>
            <dl><dt>支付金额</dt><dd class="amount hl-mono">¥{{ amount }}</dd>
                <dt>订单号</dt><dd class="hl-mono">{{ orderId }}</dd>
                <dt>支付时间</dt><dd class="hl-mono">{{ payTime }}</dd></dl>
            <template #stub><div class="return">
                <p><HlCounter :value="countdown" /> 秒后返回首页</p>
                <HlButton variant="primary" @click="goHome">返回首页</HlButton>
                <HlButton @click="goHome">继续逛社区</HlButton>
            </div></template>
        </HlTicket>
    </main>
</template>
<style scoped>
.receipt-page { min-height:100dvh; display:grid; place-items:center; padding:var(--hl-space-5); background-color:var(--hl-bg,var(--hl-canvas)); }
.receipt { width:min(100%,480px); min-width:0; box-shadow:var(--hl-shadow-pop); }
.receipt :deep(.hl-ticket__body) { padding:0; }
header { display:flex; align-items:center; gap:var(--hl-space-3); border-bottom:var(--hl-sticker-border); padding:var(--hl-space-6); background:var(--hl-qa-fill); color:var(--hl-qa-on-fill); }
h1,p { margin:0; }
dl { margin:0; display:grid; gap:var(--hl-space-1); padding:var(--hl-space-6); }
dt { color:var(--hl-ink-3); font-size:var(--hl-text-sm); }
dd { margin:0 0 var(--hl-space-2); overflow-wrap:anywhere; }
.amount { font-size:var(--hl-text-3xl); font-weight:800; }
.return { width:100%; display:flex; align-items:center; justify-content:center; flex-wrap:wrap; gap:var(--hl-space-3); padding:var(--hl-space-2); }
.return p { width:100%; text-align:center; }
</style>
