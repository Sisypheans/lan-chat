import { createRouter, createWebHashHistory } from 'vue-router'

const chat = () => import('@/page/chat/chat.vue')

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    // 收到消息后组件会跳 /chat，这里必须注册该路径，否则 router-view 匹配不到任何组件，
    // 页面只剩 .main 的灰色背景（#f2f2f2），看起来就是“整个聊天页面变灰”
    {
      path: '/',
      redirect: '/chat'
    },
    {
      path: '/chat',
      component: chat
    },
    // 兜底：未知路径回到聊天页，避免出现空白灰屏
    {
      path: '/:pathMatch(.*)*',
      redirect: '/chat'
    }
  ],
  linkActiveClass: 'active' //用 active 替换点击时添加的class
})
export default router
