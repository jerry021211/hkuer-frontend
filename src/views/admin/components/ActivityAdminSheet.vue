<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { HlButton, HlField, HlInput, HlSegmented, HlSelect, HlSheet, HlSkeleton, HlState, HlTextarea, toast } from '@/design'
import { activityCategories, adminActivities, type Activity } from '@/mesh/activity-api'
import { knownRejection, registrationLabel } from '@/mesh/activity'
import ActivityPoster from '@/mesh/components/ActivityPoster.vue'
import { submissionKey } from '@/mesh/moderation'
import { meshUser } from '@/mesh/session'
import ActivityRecords from './ActivityRecords.vue'
import { draftFor, draftPayload, hkTime, validateDraft, type ActivityPanel } from './activityAdmin'

const props = defineProps<{ id?: string, initial: ActivityPanel }>()
const emit = defineEmits<{ close: [], saved: [created: boolean] }>()
const labels = {
  detail: '活动详情', members: '报名名单', history: '操作记录', edit: '编辑活动',
  publish: '发布预览', stop: '提前停报', cancel: '取消活动'
}
const tabs = ['detail', 'members', 'history'].map(value => ({ value, label: labels[value as ActivityPanel] }))
const categories = activityCategories.map(value => ({ value, label: value }))
const eligibility = [{ value: 'HKU', label: '已认证港大邮箱' }, { value: 'LOGIN', label: '登录即可报名' }]
const times = [
  { key: 'opensAt', label: '报名开放' }, { key: 'closesAt', label: '报名截止' },
  { key: 'startsAt', label: '活动开始' }, { key: 'endsAt', label: '活动结束' }
] as const

const panel = ref(props.initial)
const item = ref<Activity>()
const form = ref(draftFor())
const reason = ref('')
const loading = ref(false)
const loadError = ref('')
const busy = ref(false)
const error = ref('')
const uncertain = ref(false)
const conflict = ref(false)
const frozen = computed(() => busy.value || uncertain.value || conflict.value)
const draft = computed(() => !item.value || item.value.status === 'DRAFT')
const canEdit = computed(() => draft.value || (item.value?.status === 'PUBLISHED' && item.value.phase !== 'ENDED'))
const canStop = computed(() => item.value?.status === 'PUBLISHED' && !['CLOSED', 'ENDED'].includes(item.value.phase))
const canCancel = computed(() => item.value && !draft.value && !['CANCELLED', 'ENDED'].includes(item.value.phase))
const editing = computed(() => panel.value === 'edit')
const destructive = computed(() => panel.value === 'stop' || panel.value === 'cancel')
const dirty = computed(() => editing.value && JSON.stringify(form.value) !== JSON.stringify(draftFor(item.value)))
const keyFor = submissionKey()
const account = meshUser.value?.userId
let disposed = false

async function load() {
  const id = item.value?.id ?? props.id
  if (!id || busy.value || loading.value) return
  loading.value = true
  loadError.value = ''
  try {
    const latest = await adminActivities.detail(id)
    if (disposed) return
    item.value = latest
    form.value = draftFor(latest)
    reason.value = ''
    if (conflict.value || (editing.value && !canEdit.value) || (panel.value === 'publish' && !draft.value)) {
      panel.value = 'detail'
      emit('saved', false)
    }
    error.value = ''
    conflict.value = false
  } catch (e) {
    loadError.value = (e as Error).message || '无法获取活动详情'
  } finally {
    loading.value = false
  }
}

function switchPanel(next: ActivityPanel) {
  if (busy.value || uncertain.value) return
  if (editing.value) form.value = draftFor(item.value)
  error.value = ''
  reason.value = ''
  panel.value = next
}

function mayClose() {
  if (busy.value) return false
  if (uncertain.value) return window.confirm('本次操作的结果尚未确认。离开后请先核对活动列表和操作记录，避免重复提交。')
  return !dirty.value || window.confirm('要放弃尚未保存的修改吗？')
}

async function submit() {
  if (loading.value || busy.value || conflict.value || !account || account !== meshUser.value?.userId) return
  const action = panel.value
  const current = item.value
  const text = reason.value.trim()
  if (editing.value) error.value = validateDraft(form.value)
  else if (destructive.value && !text) error.value = '请填写具体原因'
  else error.value = ''
  if (error.value) return
  busy.value = true
  try {
    const payload = editing.value ? draftPayload(form.value, current) : undefined
    const expectedVersion = current?.version ?? 0
    const requestKey = keyFor({ account, id: current?.id, action, expectedVersion, payload, reason: text })
    const write = { expectedVersion, requestKey }
    let saved: Activity
    if (action === 'edit' && payload) {
      const body = { ...payload, ...write }
      saved = current ? await adminActivities.edit(current.id, body) : await adminActivities.create(body)
    } else if (current && action === 'publish') {
      saved = await adminActivities.publish(current.id, write)
    } else if (current && (action === 'stop' || action === 'cancel')) {
      saved = await adminActivities[action](current.id, { ...write, reason: text })
    } else return
    if (disposed || account !== meshUser.value?.userId) return
    item.value = saved
    form.value = draftFor(saved)
    uncertain.value = false
    panel.value = 'detail'
    toast.success(action === 'edit' ? (current ? '修改已保存' : '已保存草稿') : '操作已提交，已更新活动状态')
    emit('saved', !current)
  } catch (e) {
    const err = e as Error & { code?: string }
    conflict.value = String(err.code) === '409'
    uncertain.value = !knownRejection(err)
    error.value = uncertain.value
      ? '暂时无法确认操作结果。请使用原请求重试，系统会核对本次操作。'
      : err.message || '操作失败，请稍后重试'
  } finally {
    busy.value = false
  }
}

onMounted(load)
onBeforeUnmount(() => { disposed = true })
onBeforeRouteLeave(mayClose)
</script>

<template>
  <HlSheet :key="panel" :open="true" :title="!item && !props.id ? '新建活动' : labels[panel]"
    max-width="690px" :closable="!busy" @close="mayClose() && emit('close')">
    <HlSkeleton v-if="loading" height="220px" />
    <HlState v-else-if="loadError" kind="error" :description="loadError" action-label="重试" @action="load" />
    <form v-else-if="editing" class="admin-form" @submit.prevent="submit">
      <p v-if="!draft" class="note">活动已发布，仅可修改活动名称和介绍。其他信息已锁定。</p>
      <HlField label="活动名称" for-id="activity-title" required :counter="form.title.length + '/120'">
        <HlInput id="activity-title" v-model="form.title" :maxlength="120" :disabled="frozen" placeholder="例如：春季校园招聘宣讲会" />
      </HlField>
      <div class="admin-form__row">
        <HlField label="活动类别" for-id="activity-category" required>
          <HlSelect id="activity-category" v-model="form.category" :options="categories" :disabled="frozen || !draft" />
        </HlField>
        <HlField label="主办方" for-id="activity-organizer" required>
          <HlInput id="activity-organizer" v-model="form.organizer" :maxlength="100" :disabled="frozen || !draft" />
        </HlField>
      </div>
      <HlField label="地点" for-id="activity-location" required>
        <HlInput id="activity-location" v-model="form.location" :maxlength="200" :disabled="frozen || !draft" />
      </HlField>
      <div class="admin-form__row">
        <HlField label="报名资格" for-id="activity-eligibility" required>
          <HlSelect id="activity-eligibility" v-model="form.eligibility" :options="eligibility" :disabled="frozen || !draft" />
        </HlField>
        <HlField label="报名名额" for-id="activity-capacity" required>
          <input id="activity-capacity" v-model.number="form.capacity" type="number" min="1" max="10000" step="1" :disabled="frozen || !draft" />
        </HlField>
      </div>
      <div class="timezone">时间安排 · 香港时间 (UTC+8)</div>
      <div class="admin-form__row">
        <HlField v-for="field in times" :key="field.key" :label="field.label" :for-id="field.key" required>
          <input :id="field.key" v-model="form[field.key]" type="datetime-local" :disabled="frozen || !draft" />
        </HlField>
      </div>
      <HlField label="活动介绍" for-id="activity-description" required :counter="form.description.length + '/5000'">
        <HlTextarea id="activity-description" v-model="form.description" :rows="5" :maxlength="5000" :disabled="frozen"
          placeholder="介绍活动内容、参与方式和注意事项" />
      </HlField>
    </form>
    <div v-else-if="item" class="admin-form">
      <HlSegmented v-if="!destructive && panel !== 'publish'" :model-value="panel" :options="tabs"
        aria-label="活动管理" @update:model-value="switchPanel($event as ActivityPanel)" />
      <ActivityPoster v-if="panel === 'publish'" :activity="item" />
      <div>
        <span class="admin-cell-sub">{{ registrationLabel(item) }} · 第 {{ item.version }} 版 · 香港时间</span>
        <h3>{{ item.title }}</h3>
      </div>
      <ActivityRecords v-if="panel === 'members' || panel === 'history'" :activity="item" :panel="panel" />
      <template v-else-if="destructive">
        <p class="note warning" v-if="panel === 'stop'">
          停报后不能重新开放。已报名的 {{ item.confirmedCount }} 人仍可参加，并可在原截止时间前退出。释放的名额不再补录。
        </p>
        <p class="note warning" v-else>
          整场活动将永久取消，所有报名均会失效。系统将通知仍在名单中的参与者，后台保留历史记录。
        </p>
        <HlField :label="panel === 'stop' ? '停报原因' : '取消原因'" for-id="activity-reason" required
          :counter="reason.length + '/500'" hint="原因将保存在操作记录中。">
          <HlTextarea id="activity-reason" v-model="reason" :rows="3" :maxlength="500" :disabled="frozen" />
        </HlField>
      </template>
      <template v-else>
        <div class="admin-kv">
          <div class="admin-kv__row"><span class="admin-kv__label">主办方</span><span>{{ item.organizer }} · {{ item.category }}</span></div>
          <div class="admin-kv__row"><span class="admin-kv__label">地点</span><span>{{ item.location }}</span></div>
          <div class="admin-kv__row"><span class="admin-kv__label">活动时间</span><span>{{ hkTime(item.startsAt) }} 至 {{ hkTime(item.endsAt) }}</span></div>
          <div class="admin-kv__row"><span class="admin-kv__label">报名时间</span><span>{{ hkTime(item.opensAt) }} 至 {{ hkTime(item.closesAt) }}</span></div>
          <div class="admin-kv__row"><span class="admin-kv__label">报名资格</span><span>{{ item.eligibility === 'HKU' ? '已认证港大邮箱' : '登录即可报名' }}</span></div>
          <div class="admin-kv__row"><span class="admin-kv__label">报名名额</span><span>{{ item.capacity }} 人 · {{ item.status === 'CANCELLED' ? '原名单' : '已报名' }} {{ item.confirmedCount }} 人</span></div>
        </div>
        <p class="description">{{ item.description }}</p>
        <p v-if="panel === 'publish'" class="note">发布后，活动将对公众可见。请确认时间、地点、名额和资格条件，之后只能修改名称与介绍。</p>
      </template>
    </div>
    <template #footer>
      <div v-if="!loading && !loadError" class="footer">
        <p v-if="error" role="alert">{{ error }}</p>
        <template v-if="conflict && item">
          <HlButton @click="load">重新载入最新版本</HlButton>
        </template>
        <template v-else-if="editing || destructive || panel === 'publish'">
          <HlButton v-if="!uncertain" :disabled="busy" @click="mayClose() && (item ? switchPanel('detail') : emit('close'))">返回</HlButton>
          <HlButton :variant="destructive ? 'danger' : 'primary'" :loading="busy" :disabled="destructive && !reason.trim()" @click="submit">
            {{ uncertain ? '使用原请求重试' : editing ? (draft ? '保存草稿' : '保存修改') : panel === 'publish' ? '确认发布' : panel === 'stop' ? '确认停报' : '确认取消活动' }}
          </HlButton>
        </template>
        <template v-else-if="panel === 'detail'">
          <HlButton v-if="canCancel" class="danger" variant="ghost" @click="switchPanel('cancel')">取消活动</HlButton>
          <HlButton v-if="canStop" @click="switchPanel('stop')">提前停报</HlButton>
          <HlButton v-if="canEdit" @click="switchPanel('edit')">{{ draft ? '编辑草稿' : '编辑文案' }}</HlButton>
          <HlButton v-if="draft" variant="primary" @click="switchPanel('publish')">预览发布</HlButton>
          <HlButton v-if="!canEdit && !canCancel" @click="emit('close')">关闭</HlButton>
        </template>
        <HlButton v-else @click="emit('close')">关闭</HlButton>
      </div>
    </template>
  </HlSheet>
</template>

<style scoped>
h3 { margin: 4px 0 0; font-size: var(--hl-text-xl); }
.admin-form { overflow-wrap: anywhere; }
.admin-kv { margin: 0; }
input {
  width: 100%;
  min-width: 0;
  height: 44px;
  padding: 0 12px;
  border: 1px solid var(--hl-control-border);
  border-radius: var(--hl-radius-md);
  background: var(--hl-surface-sunken);
  font-size: var(--hl-text-md);
}
input:disabled, .admin-form :deep(select:disabled) { opacity: 0.6; }
.timezone { padding-top: 14px; border-top: 1px solid var(--hl-stroke); font-weight: 600; }
.note, .description { margin: 0; white-space: pre-wrap; line-height: 1.7; }
.note { padding: 12px 14px; border-radius: var(--hl-radius-md); background: var(--hl-accent-soft); color: var(--hl-accent-text); }
.warning { background: var(--hl-danger-soft); color: var(--hl-danger-text); }
.footer { display: flex; flex-wrap: wrap; width: 100%; gap: 8px; justify-content: flex-end; align-items: center; }
.footer .danger { color: var(--hl-danger-text); margin-right: auto; }
.footer [role=alert] { margin: 0; flex: 1 1 180px; color: var(--hl-danger-text); font-size: var(--hl-text-sm); }
@media (max-width: 460px) {
  .footer :deep(button) { padding: 0 9px; font-size: var(--hl-text-sm); }
  .footer [role=alert] { flex-basis: 100%; }
}
</style>
