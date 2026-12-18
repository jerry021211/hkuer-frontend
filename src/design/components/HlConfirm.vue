<script setup lang="ts">
import HlSheet from './HlSheet.vue'
import HlButton from './HlButton.vue'

const props = withDefaults(
    defineProps<{
        open: boolean
        title: string
        message: string
        confirmLabel?: string
        cancelLabel?: string
        danger?: boolean
        loading?: boolean
    }>(),
    {
        confirmLabel: '确认',
        cancelLabel: '取消',
        danger: false,
        loading: false
    }
)

const emit = defineEmits<{
    confirm: []
    cancel: []
}>()
</script>

<template>
    <HlSheet :open="props.open" :title="props.title" :closable="!props.loading" max-width="420px" @close="emit('cancel')">
        <p class="hl-confirm__msg">{{ props.message }}</p>
        <template #footer>
            <HlButton variant="secondary" :disabled="props.loading" @click="emit('cancel')">{{ props.cancelLabel }}</HlButton>
            <HlButton :variant="props.danger ? 'danger' : 'primary'" :loading="props.loading" @click="emit('confirm')">
                {{ props.confirmLabel }}
            </HlButton>
        </template>
    </HlSheet>
</template>

<style scoped>
.hl-confirm__msg {
    margin: 0;
    color: var(--hl-ink-2);
    overflow-wrap: anywhere;
}
</style>
