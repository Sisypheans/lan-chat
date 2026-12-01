import { defineStore } from 'pinia'
import { ipcRenderer } from 'electron'
import router from '../router'

export const useChatStore = defineStore('chat', {
  state: () => ({
    // 输入的搜索值
    searchText: '',
    // more弹出层
    more_show: false,
    // 当前登录用户
    user: {
      name: 'ratel',
      img: 'static/images/UserAvatar.jpg'
    },
    // 对话好友列表：目前只有局域网群聊，历史消息全部来自数据库
    chatlist: [
      {
        id: 0,
        user: {
          name: '局域网群聊',
          img: 'static/images/vue.jpg'
        },
        messages: [],
        index: 0
      }
    ],
    // 好友列表
    friendlist: [
      {
        id: 0,
        wxid: "", //微信号
        initial: '新的朋友', //姓名首字母
        img: 'static/images/newfriend.jpg', //头像
        signature: "", //个性签名
        nickname: "新的朋友",  //昵称
        sex: 0,   //性别 1为男，0为女
        remark: "新的朋友",  //备注
        area: "",  //地区
      },
      {
        id: 1,
        wxid: "AmorAres-", //微信号
        initial: 'A', //姓名首字母
        img: 'static/images/小姨妈.jpg', //头像
        signature: "每天我就萌萌哒", //个性签名
        nickname: "Amor",  //昵称
        sex: 0,   //性别 1为男，0为女
        remark: "Amor",  //备注
        area: "浙江 宁波",  //地区
      },
      {
        id: 2,
        wxid: "Big-fly",
        initial: 'B',
        img: 'static/images/大飞哥.jpg',
        signature: "你不知道的js",
        nickname: "fly",
        sex: 1,
        remark: "大飞哥",
        area: "奥地利 布尔根兰",
      },
      {
        id: 3,
        wxid: "microzz",
        initial: 'D',
        img: 'static/images/microzz.jpg',
        signature: "学习让我快乐让我成长",
        nickname: "microzz",
        sex: 1,
        remark: "大佬",
        area: "江西 赣州",
      },
      {
        id: 4,
        wxid: "hwn0366",
        initial: 'F',
        img: 'static/images/father.jpg',
        signature: "学习让我快乐让我成长",
        nickname: "丢",
        sex: 1,
        remark: "father",
        area: "江西 抚州",
      },
      {
        id: 5,
        wxid: "orange66",
        initial: 'J',
        img: 'static/images/orange.jpg',
        signature: "你可以笑的很阳光！",
        nickname: "orange",
        sex: 1,
        remark: "橘子",
        area: "江西 赣州",
      },
      {
        id: 6,
        wxid: "Seto_L",
        img: 'static/images/加菲猫.jpg',
        signature: "自强不息",
        nickname: "21",
        sex: 1,
        remark: "加菲",
        area: "北京 海淀",
      },
      {
        id: 7,
        wxid: "wxid_itjz73t1ajt722",
        initial: 'M',
        img: 'static/images/mother.jpg',
        signature: "开开心心就好",
        nickname: "娄娄",
        sex: 0,
        remark: "妈咪",
        area: "江西 抚州",
      },
      {
        id: 8,
        wxid: "hj960503",
        img: 'static/images/萌萌俊.jpg',
        signature: "原谅我有点蠢。。",
        nickname: "。。。。。",
        sex: 1,
        remark: "萌萌均",
        area: "江西 萍乡",
      }

    ],
    // 得知当前选择的是哪个对话
    selectId: 0,
    // 得知当前选择的是哪个好友
    selectFriendId: 0
  }),

  getters: {
    // 筛选出含有搜索值的聊天列表
    searchedChatlist(state) {
      return state.chatlist.filter(sessions => sessions.user.name.includes(state.searchText))
    },
    // 筛选出含有搜索值的好友列表
    searchedFriendlist(state) {
      return state.friendlist.filter(friends => friends.remark.includes(state.searchText))
    },
    // 通过当前选择是哪个对话匹配相应的对话
    selectedChat(state) {
      return state.chatlist.find(session => session.id === state.selectId)
    },
    // 通过当前选择是哪个好友匹配相应的好友
    selectedFriend(state) {
      return state.friendlist.find(friend => friend.id === state.selectFriendId)
    },
    messages(state) {
      const session = state.chatlist.find(session => session.id === state.selectId)
      return session ? session.messages : []
    }
  },

  actions: {
    // 从数据库读取聊天记录（旧版本的 localStorage 缓存直接丢弃）
    async initData() {
      try {
        localStorage.removeItem('vue-chat')
      } catch (error) {
        console.log('clear legacy cache failed', error)
      }
      const group = this.chatlist.find(s => s.id === 0)
      if (!group) return
      try {
        const { selfId, messages } = await ipcRenderer.invoke('chat-history')
        group.messages = (messages || []).map(doc => ({
          content: doc.msg || (doc.file ? doc.file.name : ''),
          date: new Date(doc.ctime || Date.now()),
          self: doc.senderId === selfId,
          senderId: doc.senderId,
          file: doc.file || null,
          // 与消息同一条记录：一次 chat-history 就把「下到哪了」一起读回来
          downloadPath: doc.downloadPath || ''
        }))
      } catch (error) {
        console.log('load chat history failed', error)
      }
    },
    // 获取搜索值
    search(value) {
      this.searchText = value
    },
    // 得知用户当前选择的是哪个对话。便于匹配对应的对话框
    selectSession(value) {
      this.selectId = value
    },
    // 更改more的弹出框
    m_show(value) {
      this.more_show = value
    },
    // 得知用户当前选择的是哪个好友。
    selectFriend(value) {
      this.selectFriendId = value
    },
    // 发送信息
    sendMessage(msg) {
      let result = this.chatlist.find(session => session.id === this.selectId);
      if (!result) return
      result.messages.push({
        content: msg.content,
        date: new Date(),
        self: msg.self
      });
      if (result.user.name === '机器人') {
        setTimeout(() => {
          result.messages.push({
            content: msg.reply,
            date: new Date(),
            self: false
          });
        }, 500)
      }
    },

    // 收到组播消息，写入群聊会话
    receiveMessage(data) {
      const group = this.chatlist.find(session => session.id === 0);
      if (!group) return;
      group.messages.push({
        content: data.msg || '',
        date: new Date(data.ctime || Date.now()),
        self: false,
        senderId: data.senderId,
        file: data.file || null
      });
    },
    // 本地发送文件后，写入群聊会话
    sendFileMessage(files) {
      const group = this.chatlist.find(session => session.id === 0);
      if (!group) return;
      for (const file of files) {
        group.messages.push({
          content: file.name,
          date: new Date(),
          self: true,
          file: file
        });
      }
    },

    // 选择好友后，点击发送信息。判断在聊天列表中是否有该好友，有的话跳到该好友对话。没有的话
    // 添加该好友的对话 并置顶
    send() {
      let result = this.friendlist.find(friend => friend.id === this.selectFriendId)
      if (!result) return
      let msg = this.chatlist.find(msg => msg.user.name === result.remark)
      if (!msg) {
        this.selectId = 1
        for (let i = 0; i < this.chatlist.length; i++) {
          this.chatlist[i].id++;
          this.chatlist[i].index++;
        }
        this.chatlist.unshift({
          id: 1,
          user: {
            name: result.remark,
            img: result.img
          },
          messages: [
            {
              content: '已经置顶聊天，可以给我发信息啦！',
              date: new Date()
            }
          ],
          index: 1
        })
      } else {
        this.selectId = msg.index
        router.push({ path: '/chat' })
      }
    }
  }
})
