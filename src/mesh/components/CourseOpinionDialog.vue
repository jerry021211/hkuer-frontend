<script setup lang="ts">
import { ref, watch } from 'vue'
import { HlSheet, HlStars, HlField, HlTextarea, HlChip, HlButton } from '@/design'
const props=defineProps<{open:boolean;code:string;share?:boolean;rating?:number;comment?:string}>()
const emit=defineEmits<{'update:open':[value:boolean];save:[rating:number,comment:string]}>()
const stars=ref(0),text=ref('')
watch(()=>props.open,open=>{if(open){stars.value=props.rating||0;text.value=props.comment||''}}, { immediate: true })
const phrases=['完美的课，冲就完事了！','好课！收获很多','workload适中','老师人很好很有意思，推荐','难度有点大但值得','比较水','避雷，快跑','没考勤很nice','这课很硬核，慎选','workload大，作业多','课程内容有点水，没啥收获']
</script>
<template>
    <HlSheet :open="open" :title="share ? '生成分享卡片' : code" max-width="448px" @close="emit('update:open', false)">
        <form class="opinion" @submit.prevent="emit('save', stars, text)">
            <p>{{ share ? '给 ' + code + ' 加点评价再分享吧' : '打分和评价将在滑动投票时提交' }}</p>
            <HlField label="课程评分"><HlStars :model-value="stars" interactive :size="28" @update:model-value="stars = stars === $event ? 0 : $event" /></HlField>
            <HlField label="一句话评价（可选）" for-id="opinion-text" :counter="text.length + ' / 280'"><HlTextarea id="opinion-text" v-model="text" :maxlength="280" :rows="2" /></HlField>
            <div class="phrases"><button v-for="phrase in phrases" :key="phrase" type="button" @click="text = phrase">
                <HlChip line="course" :active="text === phrase" interactive>{{ phrase }}</HlChip></button></div>
            <footer><HlButton @click="emit('update:open', false)">取消</HlButton>
                <HlButton type="submit" variant="primary" :disabled="!share && !stars">{{ share ? '生成分享图' : '保存，再滑动投票' }}</HlButton></footer>
        </form>
    </HlSheet>
</template>
<style scoped>
.opinion { display: grid; gap: var(--hl-space-3); }
.opinion p { margin: 0; color: var(--hl-ink-2); }
.phrases, footer { display: flex; align-items: center; flex-wrap: wrap; gap: var(--hl-space-2); }
.phrases button { background: none; border: 0; padding: 0; cursor: pointer; min-height: 44px; }
footer { justify-content: flex-end; }
@media (max-width: 1023.98px) { .opinion :deep(.hl-stars__btn) { min-width: 44px; min-height: 44px; } }
</style>
