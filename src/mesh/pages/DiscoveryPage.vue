<script setup lang="ts">
import { useRoute } from 'vue-router'
import DiscoveryDetail from '../components/DiscoveryDetail.vue'
const route = useRoute()
</script>
<template>
    <div class="discovery-reader"><DiscoveryDetail :key="String(route.params.id)" :id="String(route.params.id)" /></div>
</template>
<style scoped>
.discovery-reader { max-width: 1100px; margin-inline: auto; text-align: left; }
.discovery-reader :deep(.return-link) { font-size: 14px; font-weight: 500; color: var(--hl-ink-2); }
.discovery-reader :deep(.emblem) { padding: 0; border: 0; background: transparent; color: var(--hl-ink-2); font-size: 14px; }
.discovery-reader :deep(.emblem strong) { display: grid; place-items: center; width: 40px; height: 40px; background: var(--hl-surface-sunken); border-radius: var(--hl-radius-md); font-size: 18px; }
.discovery-reader :deep(.story-text) { font-size: 16px; }
.discovery-reader :deep(.story-text img) { max-width: 100%; }
</style>
