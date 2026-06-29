const { contextBridge, ipcRenderer } = require('electron');

// 只暴露当前项目需要的能力，渲染进程不直接碰 Node API。
contextBridge.exposeInMainWorld('electronAPI', {
  // 自动保存和手动保存走同一条 IPC，方便主进程统一落盘。
  saveProgress: (data, isAuto) => ipcRenderer.invoke('save-progress', { data, isAuto }),
  
  // filters 交给前端传入，设计端和填写端可以复用同一套文件读取能力。
  readFile: (filters) => ipcRenderer.invoke('read-text-file', filters),
  readRawFile: (filters) => ipcRenderer.invoke('read-raw-file', filters),
  readBuiltInFoodComposition: () => ipcRenderer.invoke('read-builtin-food-composition'),
  saveFilesToDirectory: (payload) => ipcRenderer.invoke('save-files-to-directory', payload),
  
  // 恢复文件由主进程托管，前端只管触发检查和清理。
  checkRecoveryData: () => ipcRenderer.invoke('check-recovery-data'),
  clearRecoveryData: () => ipcRenderer.invoke('clear-recovery-data'),

  // 先留一个统一订阅入口，后面如果要加推送类通知不用再改桥接层。
  on: (channel, callback) => {
    ipcRenderer.on(channel, (_, data) => callback(data));
  }
});
