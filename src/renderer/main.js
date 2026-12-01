import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { ElMessage } from 'element-plus'
// 官方按需样式入口：会同时引入 base.css（:root 下的 --el-* 变量）与 el-message.css。
// 只引 el-message.css 的话所有 var(--el-*) 都是未定义，消息会退化成一行裸文字。
import 'element-plus/es/components/message/style/css'

import App from './App.vue'
import router from './router'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)
app.config.globalProperties.$message = ElMessage

// 聊天记录统一由主进程写入 userData/data.db，渲染层不再写 localStorage
app.mount('#app')

export default app
