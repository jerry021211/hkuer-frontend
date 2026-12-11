<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { HlButton, HlChip, HlField, HlInput, HlSelect, HlTextarea, toast } from '@/design'
import { vInputRules } from './AuthDialog.vue'

const props = defineProps<{ form: { name: string; description: string; capacity: number; skills: string[]; wechat: string; contactNote: string } }>()
const prefix = useId()
const skill = ref('')
const capacities = computed(() => [...new Set([2, 3, 4, 5, 6, 8, 10, props.form.capacity])]
    .sort((a, b) => a - b).map(n => ({ value: String(n), label: n + ' 人' })))
function add() {
    const value = skill.value.trim()
    if (!value) return
    if (!props.form.skills.includes(value)) {
        if (props.form.skills.length >= 8) { toast.info('最多 8 个标签'); return }
        props.form.skills.push(value)
    }
    skill.value = ''
}
function skillKey(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); add() }
}
</script>
<template>
    <div class="recruit">
        <HlField label="队伍名称" :for-id="prefix + '-name'" required>
            <HlInput :id="prefix + '-name'" v-model="form.name" v-input-rules="{ required: '' }" :maxlength="100" placeholder="例：COMP7404 项目组，找2-3人" />
        </HlField>
        <HlField label="招募说明" :for-id="prefix + '-description'">
            <HlTextarea :id="prefix + '-description'" v-model="form.description" :rows="3" :maxlength="300" placeholder="项目方向、期望背景、组队要求等…" />
        </HlField>
        <HlField label="期望技能标签" :for-id="prefix + '-skill'" :counter="form.skills.length + ' / 8'">
            <div v-if="form.skills.length" class="skills">
                <button v-for="(item, i) in form.skills" :key="item" type="button" :aria-label="'移除技能 ' + item" @click="form.skills.splice(i, 1)">
                    <HlChip line="course" variant="soft" interactive>{{ item }} ×</HlChip>
                </button>
            </div>
            <div class="skill-entry"><HlInput :id="prefix + '-skill'" v-model="skill" :maxlength="20" placeholder="输入技能，如 Python" @keydown="skillKey" />
                <HlButton :disabled="!skill.trim() || form.skills.length >= 8" @click="add">添加</HlButton></div>
        </HlField>
        <HlField label="人数上限" :for-id="prefix + '-capacity'">
            <HlSelect :id="prefix + '-capacity'" :model-value="String(form.capacity)" :options="capacities" @update:model-value="form.capacity = Number($event)" />
        </HlField>
        <fieldset><legend>成员专属信息（加入后可见）</legend>
            <HlField label="你的微信号" :for-id="prefix + '-wechat'"><HlInput :id="prefix + '-wechat'" v-model="form.wechat" :maxlength="50" /></HlField>
            <HlField label="微信群链接 / 说明" :for-id="prefix + '-note'"><HlInput :id="prefix + '-note'" v-model="form.contactNote" :maxlength="200" /></HlField>
        </fieldset>
    </div>
</template>
<style scoped>
.recruit, fieldset { display: grid; gap: var(--hl-space-3); min-width: 0; }
fieldset { border: var(--hl-card-border); border-radius: var(--hl-radius-md); padding: var(--hl-space-3); margin: 0; }
legend { font-size: var(--hl-text-sm); font-weight: 700; }
.skills { display: flex; flex-wrap: wrap; gap: var(--hl-space-2); }
.skills button { background: none; border: 0; padding: 0; min-height: 44px; cursor: pointer; }
.skill-entry { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--hl-space-2); }
</style>
