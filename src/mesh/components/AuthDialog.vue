<script lang="ts">
import type { ObjectDirective } from 'vue'

// HlInput renders a wrapper, so apply native validation to its input.
export const vInputRules: ObjectDirective<HTMLElement, Record<string, string>> = {
    mounted: applyRules,
    updated: applyRules
}
function applyRules(wrapper: HTMLElement, binding: { value: Record<string, string>; oldValue?: Record<string, string> | null }) {
    const input = wrapper.querySelector('input')!
    for (const key of Object.keys(binding.oldValue || {})) {
        if (!(key in binding.value)) input.removeAttribute(key)
    }
    for (const [key, value] of Object.entries(binding.value)) input.setAttribute(key, value)
}
</script>
<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { login, register, sendVerificationCode } from '@/api/user'
import { authDialog, loadSession } from '../session'
import { HlButton, HlField, HlInput, HlSegmented, HlSheet } from '@/design'
const router = useRouter(),
    route = useRoute()
const email = ref(''),
    password = ref(''),
    username = ref(''),
    code = ref(''),
    busy = ref(false),
    error = ref(''),
    notice = ref(''),
    cooldown = ref(0)
let cooldownTimer: ReturnType<typeof setInterval> | undefined
onUnmounted(()=>clearInterval(cooldownTimer))
watch(authDialog, () => {
    error.value = ''
    notice.value = ''
}, { flush: 'sync' })
async function sendCode() {
    if (cooldown.value) return
    try {
        cooldown.value = 60
        notice.value = await sendVerificationCode(email.value)
        cooldownTimer=setInterval(()=>{if(--cooldown.value<=0)clearInterval(cooldownTimer)},1000)
    } catch (e) {
        error.value = (e as Error).message
        cooldown.value = 0
    }
}
async function submit() {
    busy.value = true
    error.value = ''
    try {
        if (authDialog.value === 'register') {
            await register(username.value, password.value, username.value, email.value, code.value)
            authDialog.value = 'login'
            notice.value = '注册成功，请登录'
            return
        }
        await login(email.value, password.value)
        await loadSession()
        authDialog.value = null
        const redirect = String(route.query.redirect || '/home')
        if (route.path === '/login' || route.path === '/register')
            await router.replace(redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/home')
    } catch (e) {
        error.value = (e as Error).message
    } finally {
        busy.value = false
    }
}
</script>
<template>
    <HlSheet :open="!!authDialog" title="HKUmesh" max-width="384px" @close="authDialog = null">
        <HlSegmented :model-value="authDialog || 'login'" aria-label="账户操作"
            :options="[{ value: 'login', label: '登录' }, { value: 'register', label: '注册' }]"
            @update:model-value="authDialog = $event === 'register' ? 'register' : 'login'" />
        <form class="boarding" @submit.prevent="submit">
            <HlField label="邮箱" for-id="auth-email">
                <HlInput id="auth-email" v-model="email" v-input-rules="{ required: '' }" autocomplete="username" placeholder="请输入邮箱" />
            </HlField>
            <template v-if="authDialog === 'register'">
                <HlField label="验证码" for-id="auth-code">
                    <div class="verification">
                        <HlInput id="auth-code" v-model="code" v-input-rules="{ required: '', pattern: '[0-9]{6}', inputmode: 'numeric' }"
                            :maxlength="6" placeholder="6位验证码" />
                        <HlButton size="sm" :disabled="cooldown > 0 || !email.trim()" @click="sendCode">
                            {{ cooldown ? cooldown + '秒后重发' : '发送验证码' }}
                        </HlButton>
                    </div>
                </HlField>
                <HlField label="用户名" for-id="auth-name">
                    <HlInput id="auth-name" v-model="username" v-input-rules="{ required: '' }" :maxlength="20" placeholder="设置用户名" />
                </HlField>
            </template>
            <HlField label="密码" for-id="auth-password">
                <HlInput id="auth-password" v-model="password" type="password"
                    v-input-rules="{ required: '', minlength: authDialog === 'register' ? '6' : '1' }"
                    :autocomplete="authDialog === 'register' ? 'new-password' : 'current-password'"
                    :placeholder="authDialog === 'register' ? '至少6位' : '请输入密码'" />
            </HlField>
            <RouterLink v-if="authDialog === 'login'" to="/forgot-password" @click="authDialog = null">忘记密码？</RouterLink>
            <p v-if="error" role="alert">{{ error }}</p><p v-if="notice" role="status">{{ notice }}</p>
            <HlButton variant="primary" type="submit" :loading="busy">{{ busy ? '请稍候…' : authDialog === 'register' ? '注册' : '登录' }}</HlButton>
        </form>
    </HlSheet>
</template>
<style scoped>
.boarding { display: grid; gap: var(--hl-space-4); margin-top: var(--hl-space-5); }
.verification { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--hl-space-2); }
.boarding p { margin: 0; }
.boarding [role="alert"] { color: var(--hl-danger-text); }
.boarding [role="status"] { color: var(--hl-qa-text); }
.boarding a { display: inline-flex; align-items: center; width: fit-content; }
@media (max-width: 1023.98px) {
    .boarding a, :deep(.hl-segmented__item) { min-height: 44px; }
}
</style>
