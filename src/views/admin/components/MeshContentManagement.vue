<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  HlButton,
  HlField,
  HlIcon,
  HlInput,
  HlSegmented,
  HlSelect,
  HlSheet,
  HlSkeleton,
  HlState,
  HlSwitch,
  HlTextarea,
  toast
} from '@/design'
import {
  createAdminAnnouncement,
  createAdminCourse,
  formatAdminTime,
  getAdminContentList,
  resolvePostDetailPath,
  updateAdminAnnouncement,
  updateAdminContentStatus,
  type AdminContentItem
} from '@/api/console'
import { postStatusText } from '@/mesh/moderation'
import AdminPagination from './AdminPagination.vue'
import { refreshAdminBadges } from '../adminState'

const kind = ref('post')
const statusFilter = ref('')
const keyword = ref('')
const page = ref(1)
const pageSize = 20
const total = ref(0)
const records = ref<AdminContentItem[]>([])
const loading = ref(false)

const statusModalOpen = ref(false)
const targetItem = ref<{ id: string; title: string; nextStatus: number } | null>(null)
const statusReason = ref('')
const busy = ref(false)

const courseModalOpen = ref(false)
const courseForm = reactive({
  code: '',
  name: '',
  subtitle: '',
  description: '',
  level: 'UG',
  subject: '',
  credits: '6'
})

const annModalOpen = ref(false)
const editingAnnId = ref<string | null>(null)
const annForm = reactive({
  title: '',
  content: '',
  category: '社区公告',
  pinned: false
})

const KIND_OPTIONS = [
  { value: 'post', label: '帖子' },
  { value: 'answer', label: '问答回答' },
  { value: 'course', label: '课程' },
  { value: 'review', label: '课程评价' },
  { value: 'material', label: '课程资料' },
  { value: 'group', label: '学习小组' },
  { value: 'announcement', label: '公告' }
]

const statusOptions = computed(() => {
  if (kind.value === 'post') {
    return [
      { value: '', label: '全部状态' },
      { value: '1', label: '已公开' },
      { value: '2', label: '已隐藏' },
      { value: '3', label: '广告待核' },
      { value: '4', label: '审核中' },
      { value: '5', label: '审核未通过' }
    ]
  }
  return [
    { value: '', label: '全部状态' },
    { value: '1', label: '公开' },
    { value: '2', label: '已隐藏' }
  ]
})

function statusMeta(item: AdminContentItem) {
  if (kind.value === 'post') {
    const label = postStatusText(item.status)
    if (item.status === 1) return { label, cls: 'admin-pill--ok' }
    if (item.status === 5) return { label, cls: 'admin-pill--danger' }
    return { label, cls: 'admin-pill--warn' }
  }
  return item.status === 1
    ? { label: '公开', cls: 'admin-pill--ok' }
    : { label: '已隐藏', cls: 'admin-pill--neutral' }
}

function detailLink(item: AdminContentItem): string | null {
  if (kind.value === 'post') return resolvePostDetailPath(item.id, item.kind)
  if (kind.value === 'course') return `/courses/${item.id}`
  if (kind.value === 'announcement') return `/announcements/${item.id}`
  return null
}

async function load() {
  loading.value = true
  try {
    const res = await getAdminContentList({
      kind: kind.value,
      keyword: keyword.value.trim() || undefined,
      status: statusFilter.value ? Number(statusFilter.value) : null,
      current: page.value,
      size: pageSize
    })
    records.value = res.records || []
    total.value = res.total || 0
  } catch (e) {
    toast.error((e as Error).message || '加载内容列表失败')
    records.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

watch(kind, () => {
  statusFilter.value = ''
  page.value = 1
  load()
})

watch(statusFilter, () => {
  page.value = 1
  load()
})

function onSearch() {
  page.value = 1
  load()
}

function onReset() {
  keyword.value = ''
  statusFilter.value = ''
  page.value = 1
  load()
}

function onPageChange(next: number) {
  page.value = next
  load()
}

function openStatusModal(item: AdminContentItem) {
  targetItem.value = {
    id: item.id,
    title: item.title,
    nextStatus: item.status === 1 ? 2 : 1
  }
  statusReason.value = ''
  statusModalOpen.value = true
}

async function submitStatusChange() {
  if (!targetItem.value || busy.value) return
  if (!statusReason.value.trim()) {
    toast.error('请填写处理理由')
    return
  }
  busy.value = true
  try {
    await updateAdminContentStatus({
      kind: kind.value,
      id: targetItem.value.id,
      status: targetItem.value.nextStatus,
      reason: statusReason.value.trim()
    })
    toast.success(targetItem.value.nextStatus === 1 ? '已恢复公开' : '已隐藏内容')
    statusModalOpen.value = false
    await Promise.all([load(), refreshAdminBadges()])
  } catch (e) {
    toast.error((e as Error).message || '更新状态失败')
  } finally {
    busy.value = false
  }
}

function openCreateCourse() {
  Object.assign(courseForm, {
    code: '',
    name: '',
    subtitle: '',
    description: '',
    level: 'UG',
    subject: '',
    credits: '6'
  })
  courseModalOpen.value = true
}

async function submitCourse() {
  if (busy.value) return
  const code = courseForm.code.trim()
  const name = courseForm.name.trim()
  const subject = courseForm.subject.trim()
  const credits = Number(courseForm.credits)
  if (!code || !name || !subject) {
    toast.error('请完整填写课程编号、名称和学科')
    return
  }
  if (subject.length > 32) {
    toast.error('学科名称最多 32 字')
    return
  }
  if (Number.isNaN(credits) || credits < 0 || credits > 60) {
    toast.error('学分须在 0 至 60 之间')
    return
  }
  busy.value = true
  try {
    await createAdminCourse({
      code,
      name,
      subtitle: courseForm.subtitle.trim(),
      description: courseForm.description.trim(),
      level: courseForm.level,
      subject,
      credits
    })
    toast.success('课程已创建')
    courseModalOpen.value = false
    if (kind.value === 'course') {
      page.value = 1
      await load()
    } else {
      kind.value = 'course'
    }
  } catch (e) {
    toast.error((e as Error).message || '创建课程失败')
  } finally {
    busy.value = false
  }
}

function openCreateAnnouncement() {
  editingAnnId.value = null
  Object.assign(annForm, {
    title: '',
    content: '',
    category: '社区公告',
    pinned: false
  })
  annModalOpen.value = true
}

function openEditAnnouncement(item: AdminContentItem) {
  editingAnnId.value = item.id
  Object.assign(annForm, {
    title: item.title || '',
    content: item.content || '',
    category: item.category || '社区公告',
    pinned: Boolean(item.pinned)
  })
  annModalOpen.value = true
}

async function submitAnnouncement() {
  if (busy.value) return
  const title = annForm.title.trim()
  const content = annForm.content.trim()
  const category = annForm.category.trim() || '社区公告'
  if (!title || !content) {
    toast.error('请填写公告标题和正文')
    return
  }
  if (category.length > 32) {
    toast.error('公告分类最多 32 字')
    return
  }
  busy.value = true
  try {
    if (editingAnnId.value) {
      await updateAdminAnnouncement(editingAnnId.value, {
        title,
        content,
        pinned: annForm.pinned,
        category
      })
      toast.success('公告已更新')
    } else {
      await createAdminAnnouncement({
        title,
        content,
        pinned: annForm.pinned,
        category
      })
      toast.success('公告已发布')
    }
    annModalOpen.value = false
    if (kind.value === 'announcement') {
      page.value = 1
      await load()
    } else {
      kind.value = 'announcement'
    }
  } catch (e) {
    toast.error((e as Error).message || '保存公告失败')
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="admin-page">
    <header class="admin-page__head">
      <div>
        <h1 class="admin-page__title">内容与公告管理</h1>
        <p class="admin-page__sub">统一检索并上下架社区内容，维护课程目录与站内公告</p>
      </div>
      <div class="admin-page__actions">
        <HlButton variant="secondary" size="sm" @click="openCreateCourse">
          <HlIcon name="plus" :size="15" />
          新增课程
        </HlButton>
        <HlButton variant="primary" size="sm" @click="openCreateAnnouncement">
          <HlIcon name="plus" :size="15" />
          发布公告
        </HlButton>
      </div>
    </header>

    <div class="admin-toolbar">
      <HlSegmented v-model="kind" :options="KIND_OPTIONS" aria-label="内容类型" />
      <div class="admin-toolbar__group">
        <div style="width: 140px">
          <HlSelect v-model="statusFilter" :options="statusOptions" />
        </div>
        <div style="width: 220px">
          <HlInput v-model="keyword" placeholder="搜索 ID / 标题 / 编号" @keydown.enter="onSearch" />
        </div>
        <HlButton size="sm" variant="primary" @click="onSearch">搜索</HlButton>
        <HlButton size="sm" variant="secondary" @click="onReset">重置</HlButton>
      </div>
    </div>

    <section class="admin-table-card">
      <div class="admin-table-card__head">
        <h2 class="admin-table-card__title">内容列表</h2>
        <span class="admin-table-card__meta hl-numeric">共 {{ total }} 条</span>
      </div>

      <HlSkeleton v-if="loading && !records.length" height="180px" style="margin: 16px" />
      <HlState
        v-else-if="!records.length"
        kind="empty"
        title="暂无匹配内容"
        description="尝试调整筛选条件或切换内容分类。"
      />
      <div v-else class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>标题 / 内容</th>
              <th v-if="kind === 'course'">课程编号 / 学科</th>
              <th v-if="kind === 'announcement'">分类与置顶</th>
              <th>状态</th>
              <th>创建时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in records" :key="item.id">
              <td>
                <div class="admin-cell-primary admin-cell-ellipsis" :title="item.title">{{ item.title }}</div>
                <span class="admin-cell-sub admin-cell-mono">#{{ item.id }}</span>
              </td>
              <td v-if="kind === 'course'">
                <div class="admin-cell-primary admin-cell-mono">{{ item.code || '—' }}</div>
                <span class="admin-cell-sub">{{ item.level }} · {{ item.subject }}</span>
              </td>
              <td v-if="kind === 'announcement'">
                <span class="admin-pill admin-pill--neutral">{{ item.category || '社区公告' }}</span>
                <span v-if="item.pinned" class="admin-pill admin-pill--ok" style="margin-left: 6px">置顶</span>
              </td>
              <td>
                <span class="admin-pill" :class="statusMeta(item).cls">
                  {{ statusMeta(item).label }}
                </span>
              </td>
              <td class="admin-cell-mono">{{ formatAdminTime(item.createdAt) }}</td>
              <td>
                <div class="admin-row-actions">
                  <HlButton
                    v-if="kind === 'announcement'"
                    size="sm"
                    variant="secondary"
                    @click="openEditAnnouncement(item)"
                  >
                    编辑
                  </HlButton>
                  <HlButton
                    v-if="kind !== 'post' || ![4, 5].includes(item.status)"
                    size="sm"
                    :variant="item.status === 1 ? 'danger' : 'primary'"
                    @click="openStatusModal(item)"
                  >
                    {{ item.status === 1 ? '隐藏' : '恢复公开' }}
                  </HlButton>
                  <RouterLink
                    v-if="kind === 'post'"
                    :to="'/moderation/' + item.id"
                    target="_blank"
                    class="admin-link"
                  >
                    审核
                  </RouterLink>
                  <RouterLink
                    v-if="detailLink(item)"
                    :to="detailLink(item)!"
                    target="_blank"
                    class="admin-link"
                  >
                    查看
                    <HlIcon name="externalLink" :size="13" />
                  </RouterLink>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <AdminPagination :page="page" :page-size="pageSize" :total="total" :loading="loading" @change="onPageChange" />
    </section>

    <HlSheet
      :open="statusModalOpen"
      :title="targetItem?.nextStatus === 1 ? '恢复内容公开' : '隐藏内容'"
      max-width="480px"
      :closable="!busy"
      @close="statusModalOpen = false"
    >
      <div class="admin-kv" v-if="targetItem">
        <div class="admin-kv__row">
          <span class="admin-kv__label">目标内容</span>
          <span class="admin-kv__val">{{ targetItem.title }}</span>
        </div>
        <div class="admin-kv__row">
          <span class="admin-kv__label">目标 ID</span>
          <span class="admin-kv__val admin-cell-mono">#{{ targetItem.id }}</span>
        </div>
      </div>
      <HlField label="处理理由（写入审计日志并通知作者）" for-id="content-reason" required>
        <HlTextarea
          id="content-reason"
          v-model="statusReason"
          :rows="3"
          :maxlength="500"
          placeholder="请填写隐藏或恢复原因..."
        />
      </HlField>
      <template #footer>
        <HlButton variant="secondary" :disabled="busy" @click="statusModalOpen = false">取消</HlButton>
        <HlButton
          :variant="targetItem?.nextStatus === 1 ? 'primary' : 'danger'"
          :loading="busy"
          :disabled="!statusReason.trim()"
          @click="submitStatusChange"
        >
          确认执行
        </HlButton>
      </template>
    </HlSheet>

    <HlSheet :open="courseModalOpen" title="新增课程" max-width="560px" :closable="!busy" @close="courseModalOpen = false">
      <div class="admin-form">
        <div class="admin-form__row">
          <HlField label="课程编号" for-id="course-code" required>
            <HlInput id="course-code" v-model="courseForm.code" :maxlength="32" placeholder="例如 COMP7103" />
          </HlField>
          <HlField label="课程级别" for-id="course-level" required>
            <HlSelect
              id="course-level"
              v-model="courseForm.level"
              :options="[
                { value: 'UG', label: '本科 UG' },
                { value: 'PG', label: '研究生 PG' }
              ]"
            />
          </HlField>
        </div>
        <HlField label="课程名称" for-id="course-name" required>
          <HlInput id="course-name" v-model="courseForm.name" :maxlength="200" placeholder="课程英文或正式名称" />
        </HlField>
        <HlField label="中文名 / 副标题" for-id="course-sub">
          <HlInput id="course-sub" v-model="courseForm.subtitle" :maxlength="200" placeholder="选填" />
        </HlField>
        <div class="admin-form__row">
          <HlField label="学科（最多 32 字）" for-id="course-subject" required>
            <HlInput id="course-subject" v-model="courseForm.subject" :maxlength="32" placeholder="例如 Computer Science" />
          </HlField>
          <HlField label="学分" for-id="course-credits">
            <HlInput id="course-credits" v-model="courseForm.credits" type="number" placeholder="6" />
          </HlField>
        </div>
        <HlField label="课程介绍" for-id="course-desc">
          <HlTextarea id="course-desc" v-model="courseForm.description" :rows="4" :maxlength="5000" placeholder="课程简介、考核方式等（选填）" />
        </HlField>
      </div>
      <template #footer>
        <HlButton variant="secondary" :disabled="busy" @click="courseModalOpen = false">取消</HlButton>
        <HlButton variant="primary" :loading="busy" @click="submitCourse">保存课程</HlButton>
      </template>
    </HlSheet>

    <HlSheet
      :open="annModalOpen"
      :title="editingAnnId ? '编辑公告' : '发布公告'"
      max-width="580px"
      :closable="!busy"
      @close="annModalOpen = false"
    >
      <div class="admin-form">
        <div class="admin-form__row">
          <HlField label="公告分类" for-id="ann-cat">
            <HlInput id="ann-cat" v-model="annForm.category" :maxlength="32" placeholder="社区公告" />
          </HlField>
          <HlField label="首页置顶">
            <div style="height: 44px; display: flex; align-items: center">
              <HlSwitch v-model="annForm.pinned" label="在首页置顶展示" />
            </div>
          </HlField>
        </div>
        <HlField label="公告标题" for-id="ann-title" required>
          <HlInput id="ann-title" v-model="annForm.title" :maxlength="200" placeholder="请输入公告标题" />
        </HlField>
        <HlField label="公告正文" for-id="ann-content" required>
          <HlTextarea id="ann-content" v-model="annForm.content" :rows="6" :maxlength="10000" placeholder="请输入公告详细内容..." />
        </HlField>
      </div>
      <template #footer>
        <HlButton variant="secondary" :disabled="busy" @click="annModalOpen = false">取消</HlButton>
        <HlButton variant="primary" :loading="busy" @click="submitAnnouncement">
          {{ editingAnnId ? '保存修改' : '立即发布' }}
        </HlButton>
      </template>
    </HlSheet>
  </section>
</template>
