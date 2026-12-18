<script setup lang="ts">
import { useRouter } from 'vue-router'
import { HlState } from '@/design'

const router = useRouter()
</script>

<template>
    <section class="not-found">
        <HlState
            title="页面不存在"
            description="你访问的地址可能已移动或输入有误。"
            action-label="返回首页"
            @action="router.push('/home')"
        />
    </section>
</template>

<style scoped>
.not-found {
    max-width: 560px;
    margin: 48px auto;
}
</style>
