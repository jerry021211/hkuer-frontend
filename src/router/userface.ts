const userHomeRoutes = {
    path: "/user",
    component: () => import("@/views/user/index.vue"),
    children: [
        {
            path: "treehole/:page?",
            component: () => import("@/views/user/components/treeHole.vue"),
        },
        {
            path: "rating/:page?",
            component: () => import("@/views/user/components/Rating.vue"),
        },
        {
            path: "teacher/:id",
            component: () => import("@/views/user/components/TeacherDetail.vue"),
        },
        {
            path: "post",
            component: () => import("@/views/user/components/Post.vue"),
        },
        {
            path: "post/:id",
            component: () => import("@/views/user/components/PostDetail.vue"),
        },
        {
            path: "comment/:page?",
            component: () => import("@/views/user/components/Comment.vue"),
        },
        {
            path: "like/:page?",
            component: () => import("@/views/user/components/Like.vue"),
        },
        {
            path: "favorite/:page?",
            component: () => import("@/views/user/components/Favorite.vue"),
        },
        {
            path: "history/:page?",
            component: () => import("@/views/user/components/History.vue"),
        },
    ]
}

export default userHomeRoutes
