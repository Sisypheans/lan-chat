<template>
  <div class="message">
    <div class="message-wrapper" ref="list">
      <ul v-if="selectedChat">
        <li v-for="(item, index) in selectedChat.messages" class="message-item">
          <div class="time" v-if="showTime(index)">
            <span>{{item.senderId ? item.senderId.slice(0, 8) + ' · ' : ''}}{{item.date | time}}</span>
          </div>
          <div class="message-main" :class="{ self: item.self }"> <!--判断是否是自己-->
            <img class="avatar" width="36" height="36" :src="item.self ? user.img : selectedChat.user.img" />
            <div class="content">
              <div class="text" v-if="!item.file" v-html="replaceFace(item.content)"></div>
              <div class="file-card" v-else @click="download(item.file)">
                <div class="file-name">{{item.file.name}}</div>
                <div class="file-size">{{item.file.size | size}} · 点击下载</div>
              </div>
            </div>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>

<script>
  import { mapGetters, mapState } from 'vuex'
  import { ipcRenderer } from 'electron'

  export default {
    computed: {
      ...mapGetters([
        'selectedChat',
        'messages'
      ]),
      ...mapState([
        'user',
        'emojis'
      ])
    },
    mounted() {
      //  在页面加载时让信息滚动到最下面
      setTimeout(() => this.$refs.list.scrollTop = this.$refs.list.scrollHeight, 0) // scrollTop获取位于对象最顶端和窗口中可见内容的最顶端之间的距离  scrollHeight获取对象的滚动高度
    },
    watch: {
      // 发送信息后,让信息滚动到最下面
      messages() {
        setTimeout(() => this.$refs.list.scrollTop = this.$refs.list.scrollHeight, 0)
      }
    },
    methods: {
      // 5-minute window: only show a time label when the gap from the previous
      // message reaches the threshold, or when the sender changes (a new
      // sender needs their id shown, otherwise it would be hidden by grouping).
      showTime(index) {
        const messages = this.selectedChat.messages
        if (index === 0) return true
        const current = messages[index]
        const previous = messages[index - 1]
        if ((current.senderId || '') !== (previous.senderId || '')) return true
        const currentTime = new Date(current.date).getTime()
        const previousTime = new Date(previous.date).getTime()
        if (isNaN(currentTime) || isNaN(previousTime)) return true
        return (currentTime - previousTime) >= 5 * 60 * 1000
      },
      download(file) {
        ipcRenderer.invoke('start-download', { downloadUrL: file.url })
      },
      //  在发送信息之后，将输入的内容中属于表情的部分替换成emoji图片标签
      //  再经过v-html 渲染成真正的图片
      replaceFace(con) {
        // if (con.includes('/:')) {
        //   var emojis = this.emojis;
        //   for (var i = 0; i < emojis.length; i++) {
        //     con = con.replace(emojis[i].reg, '<img src="static/emoji/' + emojis[i].file + '"  alt="" style="vertical-align: middle; width: 24px; height: 24px" />');
        //   }
        //   return con;
        // }
        return con;
      }
    },
    filters: {
      size(bytes) {
        if (!bytes && bytes !== 0) return ''
        if (bytes < 1024) return bytes + ' B'
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
        return (bytes / 1024 / 1024).toFixed(1) + ' MB'
      },
      // 将日期过滤为 hour:minutes
      time(date) {
        if (typeof date === 'string') {
          date = new Date(date);
        }
        if (date.getMinutes() < 10) {
          return date.getHours() + ':0' + date.getMinutes();
        } else {
          return date.getHours() + ':' + date.getMinutes();
        }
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
