// downloadURL 不接受目标路径，真正的落盘路径只能在 will-download 里设置。
// 保存对话框选好的路径先入队（连同文件标识），will-download 触发时按先进先出认领，
// 下载完成后再用文件标识把「已经存到哪」记下来。
// 超过 60 秒没被认领的路径视为过期：万一 downloadURL 根本没触发 will-download，
// 也不能让这条陈旧的路径套到后面别的下载上。
const pending = []
const TTL = 60 * 1000

export function pushSavePath (filePath, fileId) {
  if (filePath) pending.push({ filePath, fileId: fileId || '', at: Date.now() })
}

export function takeSavePath () {
  while (pending.length) {
    const item = pending.shift()
    if (Date.now() - item.at <= TTL) return item
  }
  return null
}
