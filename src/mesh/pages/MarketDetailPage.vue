<script setup lang="ts">
import { useRoute } from 'vue-router'
import MarketDetail from '../components/MarketDetail.vue'
const route = useRoute()
</script>
<template>
    <MarketDetail :key="String(route.params.id)" :id="String(route.params.id)" standalone class="market-reader" />
</template>
<style scoped>
.market-reader { max-width: 1044px; margin-inline: auto; }
</style>
