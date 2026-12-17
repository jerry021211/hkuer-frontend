<script setup lang="ts">
import { ref, watch } from 'vue'
import { HlAvatar, HlButton, HlChip, HlConfirm, HlSheet, HlSkeleton, HlState, toast } from '@/design'
import { courses, type GroupDetail } from '../course-api'
import GroupFields from './GroupFields.vue'
const props=defineProps<{id:string}>()
const emit=defineEmits<{close:[];changed:[]}>()
const group=ref<GroupDetail>(), error=ref(''), busy=ref(false), editing=ref(false)
const confirmation = ref<{ type: 'close' | 'leave' | 'remove'; text: string; label: string; member?: string }>()
let sequence=0
async function load(){const current=++sequence;error.value='';group.value=undefined;try{const data=await courses.groupDetail(props.id);if(current===sequence)group.value=data}catch(e){if(current===sequence)error.value=(e as Error).message}}
watch(()=>props.id,load,{immediate:true})
async function act(type:'save'|'remove'|'close'|'leave',member?:string){
    if(!group.value||busy.value)return
    busy.value=true;error.value=''
    try{
        if(type==='save')await courses.updateGroup(props.id,{name:group.value.name,description:group.value.description,capacity:group.value.capacity,skills:group.value.skills,wechat:group.value.wechat,contactNote:group.value.contactNote})
        else if(type==='remove')await courses.removeMember(props.id,member!)
        else if(type==='close')await courses.closeGroup(props.id)
        else await courses.joinGroup(props.id,false)
        confirmation.value = undefined
        emit('changed');toast.success(type==='save'?'修改已保存':type==='close'?'小组已解散':type==='leave'?'已退出小组':'成员已移除')
        if(type==='close'||type==='leave')emit('close')
        else {editing.value=false;await load()}
    }catch(e){error.value=(e as Error).message;toast.error(error.value)}finally{busy.value=false}
}
</script>
<template>
    <HlSheet :open="!confirmation" :closable="!busy" :title="group?.name || '小组详情'" @close="emit('close')">
        <HlState v-if="!group && error" kind="error" :description="error" action-label="重试" @action="load" />
        <HlSkeleton v-else-if="!group" height="8rem" />
        <form v-else-if="editing" class="team" @submit.prevent="act('save')">
            <GroupFields :form="group" />
            <div class="row"><HlButton variant="primary" type="submit" :loading="busy" :disabled="!group.name.trim()">保存修改</HlButton>
                <HlButton :disabled="busy" @click="editing = false; load()">取消</HlButton></div>
        </form>
        <div v-else class="team">
            <p>{{ group.description || '暂无介绍' }}</p>
            <div class="row"><HlChip v-for="skill in group.skills" :key="skill" line="course" variant="soft">{{ skill }}</HlChip></div>
            <section v-if="group.wechat || group.contactNote" class="contact">
                <strong>成员专属信息</strong><p v-if="group.wechat">微信号：{{ group.wechat }}</p><p v-if="group.contactNote">微信群链接 / 说明：{{ group.contactNote }}</p>
            </section>
            <header><strong>小组成员 {{ group.members.length }} / {{ group.capacity }}</strong><HlButton v-if="group.own" size="sm" @click="editing = true">编辑小组</HlButton></header>
            <div v-for="member in group.members" :key="member.userId" class="member">
                <RouterLink :to="'/u/' + member.userId" class="row" @click="emit('close')"><HlAvatar :src="member.avatar" :name="member.nickname" :size="32" />{{ member.nickname }}
                    <HlChip v-if="member.owner" variant="sun">组长</HlChip></RouterLink>
                <HlButton v-if="group.own && !member.owner" size="sm" variant="ghost" @click="confirmation = { type: 'remove', text: '将 ' + member.nickname + ' 移出小组？', label: '移出', member: member.userId }">移出</HlButton>
            </div>
        </div>
        <template v-if="group && !editing" #footer>
            <HlButton v-if="group.own" variant="danger" @click="confirmation = { type: 'close', text: '解散后小组将关闭，所有成员都无法继续加入。', label: '解散' }">解散小组</HlButton>
            <HlButton v-else @click="confirmation = { type: 'leave', text: '确定退出这个小组？', label: '退出' }">退出小组</HlButton>
            <HlButton @click="emit('close')">关闭</HlButton>
        </template>
    </HlSheet>
    <HlConfirm v-if="confirmation" open danger :title="confirmation.label + '确认'" :message="confirmation.text" :confirm-label="confirmation.label"
        :loading="busy" @cancel="!busy && (confirmation = undefined)" @confirm="act(confirmation.type, confirmation.member)" />
</template>
<style scoped>
.team { display: grid; gap: var(--hl-space-3); overflow-wrap: anywhere; }
.team strong { font-weight: 600; }
.team p { line-height: 1.75; margin: 0; white-space: pre-wrap; }
.row, .member, .team header { display: flex; align-items: center; flex-wrap: wrap; gap: var(--hl-space-2); }
.member, .team header { justify-content: space-between; }
.member { border-top: var(--hl-card-border); padding-top: var(--hl-space-2); }
.member a { min-height: 44px; }
.contact { background: var(--hl-surface-sunken); padding: var(--hl-space-3); border-radius: var(--hl-radius-md); }
</style>
