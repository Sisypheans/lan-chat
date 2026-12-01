<!-- 文本输入框 -->
<template>
  <div class="text">
    <div class="composer">
      <textarea
        ref="text"
        v-model="content"
        @keyup="onKeyup"
      ></textarea>
      <div class="toolbar">
        <div class="toolbar-left">
          <button class="icon-btn" type="button" title="发送文件" @click="sendFile">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"></path>
            </svg>
          </button>
          <button class="icon-btn" type="button" title="清理共享" @click="cleanShare">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 7h16"></path>
              <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
              <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"></path>
              <path d="M10 11v6M14 11v6"></path>
            </svg>
          </button>
        </div>
        <div class="send" @click="send">
          <span>发送</span>
        </div>
      </div>
    </div>
    <transition name="appear">
      <div class="warn" v-show="warn">
        <div class="description">不能发送空白信息</div>
      </div>
    </transition>
  </div>
</template>

<script>
import { mapActions, mapState } from "pinia";
import { useChatStore } from "@/store";
import { ipcRenderer } from "electron";
export default {
  data() {
    return {
      content: "",
      reply: "未找到",
      frequency: 0,
      warn: false,
    };
  },
  created() {
    ipcRenderer.on("receive-msg", (event, arg) => {
      this.receiveMessage(arg);
      if (this.$route.path !== "/chat") {
        this.$router.push({ path: "/chat" });
      }
    });
  },
  computed: {
    ...mapState(useChatStore, ["selectId", "selectedChat"]),
  },
  methods: {
    ...mapActions(useChatStore, [
      "receiveMessage",
      "sendFileMessage",
      "sendMessage",
    ]),
    // 按回车发送信息
    onKeyup(e) {
      if (e.keyCode === 13) {
        this.send();
      }
    },
    async sendFile() {
      const files = await ipcRenderer.invoke("share-file");
      if (files && files.length) {
        this.sendFileMessage(files);
      }
    },
    async cleanShare() {
      const count = await ipcRenderer.invoke("clean-share");
      this.$message({
        type: "success",
        message: `已清理 ${count} 个共享文件`,
      });
    },
    // 点击发送按钮发送信息
    send() {
      if (this.content.length <= 1) {
        this.warn = true;
        this.content = "";
        setTimeout(() => {
          this.warn = false;
        }, 1000);
      } else {
        var msg = {
          self: true,
          content: this.content,
        };
        this.sendMessage(msg);

        ipcRenderer.invoke("send-msg", this.content).then((res) => {
          if (res) {
            this.$message({
              type: "success",
              message: res,
            });
          }
        });

        this.content = "";
      }
    },
  },
  // 在进入的时候 聚焦输入框
  mounted() {
    this.$refs.text.focus();
  },
  watch: {
    // 在选择其它对话的时候 聚焦输入框
    selectId() {
      setTimeout(() => {
        this.$refs.text.focus();
      }, 0);
    },
    // 当输入框中的值为空时 弹出提示  并在一秒后消失
    content() {
      if (this.content === "") {
        if (this.frequency === 0) {
          this.warn = true;
          this.frequency++;
          setTimeout(() => {
            this.warn = false;
          }, 1000);
        }
      }
    },
  },
};
</script>

<style lang="stylus" scoped>
.text {
  position: relative;
  height: 30%;
  box-sizing: border-box;
  /* 底部留白由 .app 的 padding 负责，这里不再补 40px */
  padding: 12px 20px 0;
  background: #fff;

  .composer {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    box-sizing: border-box;
    border: 1px solid #e2e2e2;
    border-radius: 8px;
    background: #fff;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);

    textarea {
      flex: 1;
      width: 100%;
      box-sizing: border-box;
      padding: 14px 16px;
      border: none;
      outline: none;
      resize: none;
      background: transparent;
      font-family: 'Microsoft YaHei';
      font-size: 14px;
      line-height: 1.5;
    }

    .toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 44px;
      padding: 0 14px 8px;
      box-sizing: border-box;

      .toolbar-left {
        display: flex;
        align-items: center;

        .icon-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          margin-right: 20px;
          padding: 0;
          border: none;
          background: transparent;
          color: #7c7c7c;
          cursor: pointer;

          svg {
            display: block;
            width: 22px;
            height: 22px;
          }

          &:hover {
            color: #129611;
          }
        }
      }

      .send {
        width: 68px;
        height: 28px;
        line-height: 26px;
        box-sizing: border-box;
        text-align: center;
        border: 1px solid #e5e5e5;
        border-radius: 3px;
        background: #f5f5f5;
        font-size: 14px;
        color: #7c7c7c;
        cursor: pointer;

        &:hover {
          background: rgb(18, 150, 17);
          border-color: rgb(18, 150, 17);
          color: #fff;
        }
      }
    }
  }

  .warn {
    position: absolute;
    bottom: 90px;
    right: 30px;
    width: 110px;
    height: 30px;
    line-height: 30px;
    font-size: 12px;
    text-align: center;
    border: 1px solid #bdbdbd;
    border-radius: 4px;
    box-shadow: 0 1px 5px 1px #bdbdbd;

    &.appear-enter-active, &.appear-leave-active {
      transition: all 1s;
    }

    &.appear-enter-from, &.appear-leave-to {
      opacity: 0;
    }

    &:before {
      content: ' ';
      position: absolute;
      top: 100%;
      right: 20px;
      border: 7px solid transparent;
      border-top-color: #fff;
      filter: drop-shadow(1px 3px 2px #bdbdbd);
    }
  }
}
</style>
