import { reactive } from 'vue'
import { getAdminOverview } from '@/api/console'

export const adminBadges = reactive({
  pendingModeration: 0,
  pendingReports: 0,
  pendingAppeals: 0
})

export async function refreshAdminBadges() {
  try {
    const overview = await getAdminOverview(7)
    adminBadges.pendingModeration = overview.pendingModeration || 0
    adminBadges.pendingReports = overview.pendingReports || 0
    adminBadges.pendingAppeals = overview.pendingAppeals || 0
  } catch {
  }
}
