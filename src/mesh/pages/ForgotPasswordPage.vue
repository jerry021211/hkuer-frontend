<script setup lang="ts">
import { ref } from 'vue'
import { api } from '@/utils/request'
import { getPublicKey } from '@/api/user'
import { encryptPassword } from '@/utils/encrypt'
import { authDialog } from '../session'
import { HlButton, HlCard, HlField, HlInput, HlState } from '@/design'
import { vInputRules } from '../components/AuthDialog.vue'
const email = ref(''),
    code = ref(''),
    password = ref(''),
    sent = ref(false),
    busy = ref(false),
    error = ref(''),
    done = ref(false)
async function submit() {
    busy.value = true
    error.value = ''
    try {
        if (!sent.value) {
            await api.post('/java/mesh/public/password/code', { email: email.value })
            sent.value = true
        } else {
            const key = await getPublicKey()
            await api.post('/java/mesh/public/password/reset', {
                email: email.value,
                code: code.value,
                password: encryptPassword(password.value, key)
            })
            done.value = true
        }
    } catch (e) {
        error.value = (e as Error).message
    } finally {
        busy.value = false
    }
}
</script>
<template>
    <HlCard variant="tile" class="reset-card">
        <h1 class="hl-display">忘记密码</h1>
        <p>通过注册邮箱重置密码</p>
        <HlState v-if="done" title="密码已重置" description="使用新密码登录 HKUloop" action-label="重新登录" @action="authDialog = 'login'" />
        <form v-else @submit.prevent="submit">
            <HlField label="邮箱" for-id="reset-email">
                <HlInput id="reset-email" v-model="email" type="email" v-input-rules="sent ? { required: '', readonly: '' } : { required: '' }"
                    autocomplete="email" placeholder="请输入注册邮箱" />
            </HlField>
            <template v-if="sent">
                <HlField label="验证码" for-id="reset-code">
                    <HlInput id="reset-code" v-model="code" v-input-rules="{ required: '', inputmode: 'numeric' }" :maxlength="6" placeholder="6 位验证码" />
                </HlField>
                <HlField label="新密码" for-id="reset-password">
                    <HlInput id="reset-password" v-model="password" type="password" v-input-rules="{ required: '', minlength: '6' }"
                        :maxlength="72" autocomplete="new-password" placeholder="至少 6 位" />
                </HlField>
            </template>
            <p v-if="error" role="alert">{{ error }}</p>
            <HlButton type="submit" variant="primary" :loading="busy">{{ busy ? '请稍候…' : sent ? '重置密码' : '发送验证码' }}</HlButton>
            <RouterLink to="/login">返回登录</RouterLink>
        </form>
    </HlCard>
</template>
<style scoped>
.reset-card { text-align: left; max-width: 440px; margin: var(--hl-space-6) auto; }
.reset-card h1 { margin: 0; font-size: 20px; }
.reset-card p { color: var(--hl-ink-2); }
.reset-card form { display: grid; gap: var(--hl-space-4); }
.reset-card [role="alert"] { color: var(--hl-danger-text); }
.reset-card a { color: var(--hl-accent-text); font-size: 14px; display: grid; place-items: center; min-height: 44px; }
</style>
