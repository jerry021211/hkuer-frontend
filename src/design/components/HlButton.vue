<script setup lang="ts">
const props = withDefaults(
    defineProps<{
        variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'line' | 'lime' | 'sun'
        size?: 'sm' | 'md' | 'lg'
        type?: 'button' | 'submit' | 'reset'
        loading?: boolean
        disabled?: boolean
        block?: boolean
        iconOnly?: boolean
        ariaLabel?: string
    }>(),
    {
        variant: 'secondary',
        size: 'md',
        type: 'button',
        loading: false,
        disabled: false,
        block: false,
        iconOnly: false
    }
)
</script>

<template>
    <button
        :type="props.type"
        class="hl-btn hl-tactile"
        :class="[
            `hl-btn--${props.variant}`,
            `hl-btn--${props.size}`,
            { 'hl-btn--block': props.block, 'hl-btn--icon': props.iconOnly, 'hl-btn--loading': props.loading }
        ]"
        :disabled="props.disabled || props.loading"
        :aria-label="props.ariaLabel"
        :aria-busy="props.loading || undefined"
    >
        <span v-if="props.loading" class="hl-btn__spinner" aria-hidden="true" />
        <slot />
    </button>
</template>

<style scoped>
.hl-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: var(--hl-btn-size);
    padding: 0 16px;
    border-radius: var(--hl-radius-md);
    border: 1px solid transparent;
    font-size: var(--hl-text-md);
    font-weight: 500;
    line-height: 1;
    cursor: pointer;
    user-select: none;
    white-space: nowrap;
}

.hl-btn--sm {
    --hl-btn-size: 32px;
    padding: 0 12px;
    font-size: var(--hl-text-sm);
}

.hl-btn--md {
    --hl-btn-size: 36px;
}

.hl-btn--lg {
    --hl-btn-size: 40px;
    padding: 0 20px;
}

@media (max-width: 1023.98px) {
    .hl-btn {
        --hl-btn-size: 44px;
    }
}

.hl-btn--icon {
    padding: 0;
    min-width: var(--hl-btn-size);
}

.hl-btn--block {
    width: 100%;
}

.hl-btn--primary,
.hl-btn--line,
.hl-btn--lime {
    background: var(--hl-accent);
    color: var(--hl-on-primary);
}

.hl-btn:is(.hl-btn--primary, .hl-btn--line, .hl-btn--lime):hover:enabled {
    background: var(--hl-accent-hover);
}

.hl-btn--secondary,
.hl-btn--sun {
    background: var(--hl-surface);
    border-color: var(--hl-control-border);
    color: var(--hl-ink);
}

.hl-btn--ghost {
    background: transparent;
    color: var(--hl-ink-2);
}

.hl-btn:is(.hl-btn--secondary, .hl-btn--sun, .hl-btn--ghost):hover:enabled {
    background: var(--hl-surface-sunken);
    color: var(--hl-ink);
}

.hl-btn--danger {
    background: var(--hl-danger);
    color: var(--hl-on-danger);
}

.hl-btn--danger:hover:enabled {
    background: var(--hl-danger-text);
}

.hl-btn:disabled {
    opacity: 0.52;
    cursor: not-allowed;
}

.hl-btn__spinner {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 2px solid currentColor;
    border-right-color: transparent;
    animation: hl-spin 640ms linear infinite;
}

@keyframes hl-spin {
    to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
    .hl-btn__spinner {
        animation: none;
    }
}
</style>
