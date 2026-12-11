<script setup lang="ts">
import { useRoute } from 'vue-router'
import DiscoveryDetail from '../components/DiscoveryDetail.vue'
const route = useRoute()
</script>
<template>
    <div class="discovery-reader"><DiscoveryDetail :key="String(route.params.id)" :id="String(route.params.id)" /></div>
</template>
<style scoped>
.discovery-reader { max-width: calc(1080px + var(--hl-space-5)); margin-inline: auto; }
</style>
