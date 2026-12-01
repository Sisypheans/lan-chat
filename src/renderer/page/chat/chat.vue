<template>
  <div class="content">
    <div class="chatbox">
      <message></message>
      <v-text></v-text>
    </div>
  </div>
</template>

<script>
import message from '@/components/message/message'
import vText from '@/components/text/text'
import { ipcRenderer } from "electron";
export default {
  components: {
    message,
    vText
  },
  created() {
    ipcRenderer.invoke("statr-server").then((res) => {
        if (res) {
          this.$message({
            type: "success",
            message: res,
          });
        }
      });
  },
}
</script>

<style lang="stylus" scoped>
.content
  display: flex
  height : 100%
  .chatbox
    flex: 1
    height: 100%
</style>
