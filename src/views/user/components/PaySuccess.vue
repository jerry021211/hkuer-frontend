<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HlButton, HlCounter, HlIcon, HlCard } from '@/design'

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
        <HlCard line="qa" class="receipt">
            <header><HlIcon name="check" :size="24" /><h1 class="hl-display">支付成功</h1></header>
            <dl><dt>支付金额</dt><dd class="amount hl-numeric">¥{{ amount }}</dd>
                <dt>订单号</dt><dd class="hl-mono">{{ orderId }}</dd>
                <dt>支付时间</dt><dd class="hl-mono">{{ payTime }}</dd></dl>
            <footer class="return">
                <p><HlCounter :value="countdown" /> 秒后返回首页</p>
                <HlButton variant="primary" @click="goHome">返回首页</HlButton>
            </footer>
        </HlCard>
    </main>
</template>
<style scoped>
.receipt-page { min-height: 100dvh; display: grid; place-items: center; padding: 20px; background: var(--hl-canvas); }
.receipt { width: min(100%, 480px); min-width: 0; padding: 24px; text-align: left; }
header { display: flex; align-items: center; gap: 10px; padding-bottom: 16px; border-bottom: var(--hl-card-border); }
header .hl-icon { color: var(--hl-accent-text); }
h1, p { margin: 0; }
h1 { font-size: 20px; }
dl { margin: 0; display: grid; gap: 4px; padding-block: 20px; }
dt, .return p { color: var(--hl-ink-3); font-size: 13px; }
dd { margin: 0 0 8px; overflow-wrap: anywhere; }
.amount { font-size: 24px; font-weight: 600; }
.return { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; border-top: var(--hl-card-border); padding-top: 16px; }
</style>
