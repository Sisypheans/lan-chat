import { createRouter, createWebHashHistory } from 'vue-router'

const chat = () => import('@/page/chat/chat.vue')

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      component: chat
    }
  ],
  linkActiveClass: 'active' //用 active 替换点击时添加的class
})
export default router
