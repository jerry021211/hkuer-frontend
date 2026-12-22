const adminRoutes = {
  path: '/admin',
  component: () => import('@/views/admin/AdminLayout.vue'),
  meta: { requiresAuth: true, requiresAdmin: true },
  children: [
    {
      path: '',
      name: 'admin',
      component: () => import('@/views/admin/components/Dashboard.vue')
    },
    {
      path: 'moderation',
      name: 'admin-moderation',
      component: () => import('@/views/admin/components/ModerationQueue.vue')
    },
    {
      path: 'reports',
      name: 'admin-reports',
      component: () => import('@/views/admin/components/ReportManagement.vue')
    },
    {
      path: 'appeals',
      name: 'admin-appeals',
      component: () => import('@/views/admin/components/AppealManagement.vue')
    },
    {
      path: 'content',
      name: 'admin-content',
      component: () => import('@/views/admin/components/MeshContentManagement.vue')
    },
    {
      path: 'activities',
      name: 'admin-activities',
      component: () => import('@/views/admin/components/ActivityManagement.vue')
    },
    {
      path: 'users',
      name: 'admin-users',
      component: () => import('@/views/admin/components/UserManagement.vue')
    },
    {
      path: 'audits',
      name: 'admin-audits',
      component: () => import('@/views/admin/components/AuditLogs.vue')
    },
    {
      path: 'ban',
      redirect: '/admin/users'
    },
    {
      path: 'usertype',
      redirect: '/admin/users'
    }
  ]
}

export default adminRoutes
