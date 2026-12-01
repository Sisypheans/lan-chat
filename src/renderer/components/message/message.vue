<template>
  <div class="message">
    <div class="message-wrapper" ref="list">
      <ul v-if="selectedChat">
        <li v-for="(item, index) in selectedChat.messages" class="message-item">
          <div class="time" v-if="showTime(index)">
            <span>{{ time(item.date) }}</span>
          </div>
          <div class="message-main" :class="{ self: item.self }"> <!--判断是否是自己-->
            <img class="avatar" width="36" height="36" :src="item.self ? user.img : selectedChat.user.img" />
            <div class="content">
              <div class="text" v-if="!item.file" v-html="replaceFace(item.content)"></div>
              <div class="file-card" v-else @click="openFile(item)">
                <div class="file-name">{{item.file.name}}</div>
                <div class="file-size">{{ size(item.file.size) }} · {{ fileHint(item) }}</div>
              </div>
            </div>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>

<script>
  import { mapState } from 'pinia'
  import { useChatStore } from '@/store'
  import { ipcRenderer } from 'electron'

  export default {
    computed: {
      ...mapState(useChatStore, [
        'selectedChat',
        'messages',
        'user'
      ])
    },
    mounted() {
      //  在页面加载时让信息滚动到最下面
      setTimeout(() => this.$refs.list.scrollTop = this.$refs.list.scrollHeight, 0) // scrollTop获取位于对象最顶端和窗口中可见内容的最顶端之间的距离  scrollHeight获取对象的滚动高度
      // 下载完成由主进程回调：把路径写回对应的消息（与库里 downloadPath 一致），再提示落地位置
      this.onDownloadDone = (event, data) => {
        if (data && data.fileId) this.markDownloaded(data.fileId, data.filePath)
        this.$message({ type: 'success', message: '已保存到 ' + (data && data.filePath ? data.filePath : '下载目录'), duration: 4000, showClose: true })
      }
      ipcRenderer.on('download-done', this.onDownloadDone)
    },
    beforeUnmount() {
      ipcRenderer.removeListener('download-done', this.onDownloadDone)
    },
    watch: {
      // 发送信息后,让信息滚动到最下面
      messages() {
        setTimeout(() => this.$refs.list.scrollTop = this.$refs.list.scrollHeight, 0)
      }
    },
    methods: {
      // 5-minute window: a time label is shown only when the gap from the
      // previous message reaches the threshold. The sender no longer splits the
      // group, so messages from both sides share one label inside the window.
      showTime(index) {
        const messages = this.selectedChat.messages
        if (index === 0) return true
        const currentTime = new Date(messages[index].date).getTime()
        const previousTime = new Date(messages[index - 1].date).getTime()
        if (isNaN(currentTime) || isNaN(previousTime)) return true
        return (currentTime - previousTime) >= 5 * 60 * 1000
      },
      // 把「已下载到哪」写回内存里的消息（库里同名字段由主进程负责）
      markDownloaded(fileId, filePath) {
        const messages = (this.selectedChat && this.selectedChat.messages) || []
        for (const item of messages) {
          if (item.file && item.file.id === fileId) item.downloadPath = filePath || ''
        }
      },
      // 卡片副标题：自己发的指向共享副本，已下载的指向本地已保存文件，其余提示下载
      fileHint(item) {
        if (item.self) return '点击定位文件'
        return item.downloadPath ? '已保存 · 点击定位' : '点击下载'
      },
      // 点击文件卡片：自己发的直接定位共享副本；别人发的，下过就直接定位，没下过才走下载
      async openFile(item) {
        const file = item.file || {}
        if (item.self) {
          const res = await ipcRenderer.invoke('reveal-file', { fileId: file.id })
          if (res && !res.ok) this.$message({ type: 'warning', message: res.message })
          return
        }
        const res = await ipcRenderer.invoke('download-file', {
          senderId: item.senderId,
          fileId: file.id,
          name: file.name
        })
        // 用户取消了保存对话框，什么都不做
        if (!res) return
        // 原记录指向的文件已被移动或删除，去掉「已保存」标记
        if (res.recordCleared) this.markDownloaded(file.id, '')
        // 已保存的直接定位 / 开始下载都不提示，完成后由 download-done 统一告知保存路径
        if (res.ok) return
        this.$message({ type: 'warning', message: res.message })
      },
      //  在发送信息之后，将输入的内容中属于表情的部分替换成emoji图片标签
      //  再经过v-html 渲染成真正的图片
      replaceFace(con) {
        return con;
      },
      size(bytes) {
        if (!bytes && bytes !== 0) return ''
        if (bytes < 1024) return bytes + ' B'
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
        return (bytes / 1024 / 1024).toFixed(1) + ' MB'
      },
      // 时间标签：当天只显示 时:分，更早的补日期，跨年再补年份
      time(date) {
        const d = typeof date === 'string' ? new Date(date) : date
        if (!(d instanceof Date) || isNaN(d.getTime())) return ''
        const clock = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
        const now = new Date()
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
        const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
        const dayDiff = Math.round((todayStart - dayStart) / 86400000)
        if (dayDiff <= 0) return clock
        if (dayDiff === 1) return '昨天 ' + clock
        if (dayDiff < 7) return '星期' + '日一二三四五六'[d.getDay()] + ' ' + clock
        if (d.getFullYear() === now.getFullYear()) {
          return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + clock
        }
        return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + clock
      }
    }
  }
</script>

<style lang="stylus" scoped>
   .message
      width: 100%
      height: 70%
      background: #fff
      .message-wrapper
        min-height: 100%
        max-height: 100%
        padding: 10px 15px
        box-sizing: border-box
        overflow-y: auto
        .message-item
          margin-bottom: 15px
        .time
          width: 100%
          font-size: 12px
          margin: 7px auto
          text-align: center
          span
            display: inline-block
            padding: 4px 6px
            color: #fff
            border-radius: 3px
            background-color: #dcdcdc
        .message-main
          .avatar 
            float: left
            margin-left: 15px
            border-radius: 3px
          .content
            display: inline-block
            margin-left: 10px
            position: relative
            padding: 6px 10px
            max-width: 330px
            min-height: 36px
            line-height: 24px
            box-sizing: border-box
            font-size: 14px
            text-align: left
            word-break: break-all
            background-color: #fafafa
            border-radius: 4px
            .file-card
              cursor: pointer
              min-width: 160px
              .file-name
                font-size: 14px
                color: #1aad19
              .file-size
                font-size: 12px
                color: #999
            &:before
              content: " "
              position: absolute
              top: 12px
              right: 100%
              border: 6px solid transparent
              border-right-color: #fafafa
        .self
          text-align: right
          .avatar
            float: right
            margin:0 15px
          .content 
            background-color: #b2e281
            &:before 
              right: -12px
              vertical-align: middle
              border-right-color: transparent
              border-left-color: #b2e281
</style>
