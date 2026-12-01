<template>
  <div class="app" @click="store.m_show(false)">
    <div class="main">
      <router-view></router-view>
    </div>
  </div>
</template>

<script>
import { onMounted, onUnmounted } from "vue";
import { ipcRenderer } from "electron";
import { ElMessage } from "element-plus";
import { useChatStore } from "./store";
export default {
  setup() {
    const store = useChatStore();
    store.initData();
    // 菜单「清空聊天」执行完由主进程通知：重新读一遍库，界面与数据保持一致
    const onCleared = (event, data) => {
      store.initData();
      const messages = data && typeof data.messages === "number" ? data.messages : 0;
      const files = data && typeof data.files === "number" ? data.files : 0;
      ElMessage({
        type: "success",
        message: `已清空 ${messages} 条消息、${files} 个共享文件`,
        duration: 4000,
        showClose: true,
      });
    };
    onMounted(() => ipcRenderer.on("chat-cleared", onCleared));
    onUnmounted(() => ipcRenderer.removeListener("chat-cleared", onCleared));
    return { store };
  },
};
</script>

<style lang="css">
  /* 挂载容器（index.ejs 里的 #app）；应用根节点用 .app，避免 Vue 3 mount 后出现嵌套的 #app */
  #app {
    height: 100%;
  }

  .app {
    display: flex;
    box-sizing: border-box;
    border-radius: 50px;
    height :100%;
    /* 用内边距做出上下留白，避免 height:100% + margin 带来的溢出 */
    margin: 0 auto;
    padding: 20px 0;
    background-color: #fff;
  }

  .main {
    flex: 1;
    background: #f2f2f2;
  }

  html, body {
    margin: 0px;
    padding: 0px;
    height: 100%;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    overflow: hidden;
  }

  ul, li {
    list-style: none;
    margin: 0px;
    padding: 0px;
  }

  p {
    margin: 0px;
    padding: 0px;
  }
</style>

