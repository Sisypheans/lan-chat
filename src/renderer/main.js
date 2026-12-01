import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { ElMessage } from 'element-plus'
import 'element-plus/theme-chalk/el-message.css'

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
