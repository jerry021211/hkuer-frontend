import type { Activity, ActivityDraft } from '@/mesh/activity-api'

export type ActivityPanel = 'detail' | 'members' | 'history' | 'edit' | 'publish' | 'stop' | 'cancel'

// datetime-local has no offset. Keep the HK wall clock independent of the administrator's browser zone.
export function hkInput(instant: string) {
  const iso = new Date(Date.parse(instant) + 8 * 3600000).toISOString()
  if (iso.endsWith(':00.000Z')) return iso.slice(0, 16)
  return iso.slice(0, iso.endsWith('.000Z') ? 19 : 23)
}

export function hkTime(instant: string) {
  return hkInput(instant).slice(0, 16).replace('T', ' ')
}

export function draftFor(item?: Activity): ActivityDraft {
  return {
    title: item?.title ?? '', description: item?.description ?? '',
    category: item?.category ?? '讲座', organizer: item?.organizer ?? '', location: item?.location ?? '',
    eligibility: item?.eligibility ?? 'HKU', capacity: item?.capacity ?? 100,
    opensAt: item ? hkInput(item.opensAt) : '', closesAt: item ? hkInput(item.closesAt) : '',
    startsAt: item ? hkInput(item.startsAt) : '', endsAt: item ? hkInput(item.endsAt) : ''
  }
}

export function validateDraft(form: ActivityDraft) {
  if (!form.title.trim() || !form.organizer.trim() || !form.location.trim() || !form.description.trim())
    return '请填写活动名称、主办方、地点和活动介绍'
  if (!Number.isInteger(form.capacity) || form.capacity < 1 || form.capacity > 10000)
    return '报名名额须为 1 至 10,000 之间的整数'
  const open = Date.parse(form.opensAt + '+08:00')
  const close = Date.parse(form.closesAt + '+08:00')
  const start = Date.parse(form.startsAt + '+08:00')
  const end = Date.parse(form.endsAt + '+08:00')
  if (![open, close, start, end].every(Number.isFinite)) return '请填写完整的报名和活动时间'
  if (new Date(open).getUTCFullYear() < 1000 || new Date(end).getUTCFullYear() > 9999)
    return '日期超出支持范围'
  if (open >= close) return '报名截止时间须晚于开放时间'
  if (close > start) return '报名截止时间不能晚于活动开始时间'
  if (start >= end) return '活动结束时间须晚于开始时间'
  return ''
}

export function draftPayload(form: ActivityDraft, current?: Activity): ActivityDraft {
  const base = current && current.status !== 'DRAFT' ? draftFor(current) : form
  const offset = (value: string) => value + (value.length === 16 ? ':00' : '') + '+08:00'
  return {
    ...base, title: form.title.trim(), description: form.description.trim(),
    organizer: base.organizer.trim(), location: base.location.trim(),
    opensAt: offset(base.opensAt), closesAt: offset(base.closesAt),
    startsAt: offset(base.startsAt), endsAt: offset(base.endsAt)
  }
}
