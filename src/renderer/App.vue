<template>
  <div class="app" @click="store.m_show(false)">
    <div class="main">
      <router-view></router-view>
    </div>
  </div>
</template>

<script>
import { useChatStore } from "./store";
export default {
  setup() {
    const store = useChatStore();
    store.initData();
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

