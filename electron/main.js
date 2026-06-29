const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const iconv = require('iconv-lite');
const fsPromises = fs.promises;

let mainWindow;

async function fileExists(filePath) {
  try {
    await fsPromises.access(filePath, fs.constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function getBundledFoodCompositionPath() {
  const appPath = app.getAppPath();
  const candidates = [
    path.join(appPath, 'food_composition.xlsx'),
    path.join(appPath, 'food_composition.csv'),
    path.join(__dirname, '../food_composition.xlsx'),
    path.join(__dirname, '../food_composition.csv')
  ];

  for (const candidate of candidates) {
    if (await fileExists(candidate)) {
      return candidate;
    }
  }

  return null;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    // 与 vite.config.js 中 server.port 保持一致
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools(); 
  } else {
    // 打包后前端资源固定放在 dist 里，这里直接走本地文件，
    // 避免生产环境还依赖开发服务器。
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});


ipcMain.handle('save-progress', async (event, { data, isAuto }) => {
  const userDataPath = app.getPath('userData');
  const filePath = path.join(userDataPath, 'survey_recovery.json');
  const tempWritePath = path.join(userDataPath, 'survey_recovery.json.tmp');

  try {
    const content = JSON.stringify({
      timestamp: new Date().toISOString(),
      version: '1.0',
      isAutoSave: isAuto,
      // 前端把当前会话状态整体传过来，
      // 主进程只负责可靠落盘，不重复拼装业务字段。
      storage: data 
    }, null, 2);

    // 先写临时文件再 rename，主要是为了避免写到一半时把恢复文件写坏。
    await fsPromises.writeFile(tempWritePath, content, 'utf-8');
    
    await fsPromises.rename(tempWritePath, filePath);

    // NOTE: 如果后面想保留人工存档，这里可以再补一个时间戳副本。
    // if (!isAuto) {
    //    const backupPath = path.join(userDataPath, `backup_${Date.now()}.json`);
    //    fs.copyFileSync(filePath, backupPath);
    // }

    return { success: true, path: filePath };
  } catch (error) {
    try {
      if (await fileExists(tempWritePath)) {
        await fsPromises.unlink(tempWritePath);
      }
    } catch {
      // ignore cleanup error
    }
    console.error('Save failed:', error);
    return { success: false, error: error.message };
  }
});

// 启动时静默检查恢复文件，避免前端自己去猜文件路径。
ipcMain.handle('check-recovery-data', async () => {
  try {
    const userDataPath = app.getPath('userData');
    const filePath = path.join(userDataPath, 'survey_recovery.json');
    
    if (await fileExists(filePath)) {
      const content = await fsPromises.readFile(filePath, 'utf-8');
      return { found: true, data: JSON.parse(content) };
    }
    return { found: false };
  } catch (error) {
    console.error('Read recovery failed:', error);
    return { found: false, error: error.message };
  }
});

// 用户明确放弃或正常收尾后，再清掉恢复文件；
// 否则每次启动都会反复提示旧会话。
ipcMain.handle('clear-recovery-data', async () => {
  try {
    const userDataPath = app.getPath('userData');
    const filePath = path.join(userDataPath, 'survey_recovery.json');
    if (await fileExists(filePath)) {
      await fsPromises.unlink(filePath); // 删除文件
    }
    return { success: true };
  } catch (e) {
    return { success: false };
  }
});

// 文本文件统一从主进程读取，前端拿到的始终是已经解码后的内容。
ipcMain.handle('read-text-file', async (event, filters) => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: filters || [{ name: 'All Files', extensions: ['*'] }]
  });
  
  if (canceled) {
    return { canceled: true };
  } else {
    // 先按原始字节读，再决定用什么编码解释；
    // 名单文件经常来自 Excel，编码不统一。
    const raw = await fsPromises.readFile(filePaths[0]);
    let content;

    // 带 BOM 的 UTF-8 直接按 UTF-8 处理。
    if (raw[0] === 0xEF && raw[1] === 0xBB && raw[2] === 0xBF) {
      content = raw.toString('utf-8');
    } else {
      // 先试 UTF-8，出现替换字符时再回退到 GBK，
      // 这样能兼容大部分本地导出的 CSV。
      const utf8 = raw.toString('utf-8');
      const hasReplacementChar = utf8.includes('\uFFFD');
      content = hasReplacementChar ? iconv.decode(raw, 'gbk') : utf8;
    }

    return { canceled: false, path: filePaths[0], content };
  }
});

ipcMain.handle('read-raw-file', async (event, filters) => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: filters || [{ name: 'All Files', extensions: ['*'] }]
  });

  if (canceled) {
    return { canceled: true };
  }

  const raw = await fsPromises.readFile(filePaths[0]);
  return {
    canceled: false,
    path: filePaths[0],
    base64: raw.toString('base64')
  };
});

ipcMain.handle('save-files-to-directory', async (event, payload = {}) => {
  try {
    const files = Array.isArray(payload.files) ? payload.files : [];
    if (files.length === 0) {
      return { success: false, error: '没有可导出的文件' };
    }

    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: payload.title || '选择导出保存位置',
      buttonLabel: payload.buttonLabel || '导出到此处',
      defaultPath: app.getPath('downloads'),
      properties: ['openDirectory', 'createDirectory']
    });

    if (canceled || !filePaths?.[0]) {
      return { canceled: true };
    }

    const directoryPath = filePaths[0];
    const savedFiles = [];

    for (const [index, file] of files.entries()) {
      const fileName = path.basename(file.name || `export_${index + 1}.txt`);
      const filePath = path.join(directoryPath, fileName);
      const textContent = `${file.addBom ? '\uFEFF' : ''}${String(file.content || '')}`;
      await fsPromises.writeFile(filePath, textContent, 'utf-8');
      savedFiles.push(filePath);
    }

    return { success: true, directoryPath, savedFiles };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('read-builtin-food-composition', async () => {
  try {
    const filePath = await getBundledFoodCompositionPath();

    if (!filePath) {
      return { success: false, error: '未找到内置食物成分表文件' };
    }

    const raw = await fsPromises.readFile(filePath);
    return {
      success: true,
      path: filePath,
      fileName: path.basename(filePath),
      base64: raw.toString('base64')
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
});
