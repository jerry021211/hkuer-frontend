<script setup lang="ts">
import { ref, watch } from 'vue'
import { HlSkeleton, HlState } from '@/design'
import { useRoute } from 'vue-router'
import { contentApi, type MeshPost } from '../api'
import { meshUser, authDialog } from '../session'
import CreatePage from './CreatePage.vue'
import CommerceCreatePage from './CommerceCreatePage.vue'
const route = useRoute(), post = ref<MeshPost>(), error = ref(''), loading = ref(false)
let sequence = 0
async function load() {
    const current = ++sequence
    post.value = undefined; error.value = ''
    if (!meshUser.value) return
    loading.value = true
    try {
        const result = await contentApi.editable(String(route.params.id))
        if (current === sequence) post.value = result
    } catch (e) { if (current === sequence) error.value = (e as Error).message }
    finally { if (current === sequence) loading.value = false }
}
watch(() => [route.params.id, meshUser.value?.userId], load, { immediate: true })
</script>
<template>
    <div class="edit-content">
        <HlState v-if="!meshUser" kind="gated" title="登录后编辑自己的内容" description="使用发布这条内容的账号登录" action-label="登录" @action="authDialog = 'login'" />
        <HlState v-else-if="error" kind="error" :description="error" action-label="重试" @action="load">
            <RouterLink to="/profile/posts">返回个人中心</RouterLink>
        </HlState>
        <HlSkeleton v-else-if="loading || !post" height="12rem" />
        <CommerceCreatePage v-else-if="['market','rental'].includes(post.kind)" :key="post.id" :initial="post" />
        <CreatePage v-else :key="post.id" :initial="post" />
    </div>
</template>
<style scoped>
.edit-content { max-width: 760px; margin: auto; }
</style>
