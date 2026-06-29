# HealthSurvey

HealthSurvey 是一个面向医学调查、健康随访、现场问卷录入和结构化数据采集的桌面化问卷系统。项目基于 Vue 3、Vite、Electron 和 Pinia 构建，支持问卷设计、现场录入、复杂题型填写、自动保存、异常恢复和数据导出。

当前版本：`v2.0.0`

## 功能概览

- 可视化问卷设计、预览、导入和导出
- 基础题型、矩阵题型、FFQ 食物频率题和 24 小时膳食回顾题
- 受访者名单导入、ID 核验、录入历史管理
- 自动保存、异常恢复和冻存备份 `.hsbak`
- 主数据、膳食明细和交付包导出
- 内置食物成分表，支持营养联动膳食调查

## 技术栈

- Vue 3
- Vite
- Electron
- Pinia
- Ant Design Vue
- xlsx / papaparse / csv-parse

## 快速开始

```bash
npm install
npm run dev
```

开发模式启动 Electron：

```bash
npm run electron:dev
```

构建前端资源：

```bash
npm run build
```

构建桌面安装包：

```bash
npm run electron:build
```

也可以按平台构建：

```bash
npm run electron:build:mac-app
npm run electron:build:mac-zip
npm run electron:build:win-dir
npm run electron:build:win-setup
```

## 项目结构

```text
.
├── electron/                # Electron 主进程、预加载和文件系统桥接
├── src/                     # Vue 应用源码
│   ├── components/          # 设计器、填写端和专项题型组件
│   ├── constants/           # 版本等应用元信息
│   ├── stores/              # Pinia 数据状态
│   └── utils/               # 校验、食物成分表、备份编码等工具
├── docs/                    # 项目介绍、用户指南和辅助录入模板
├── food_composition.xlsx    # 内置食物成分表
├── package.json
└── vite.config.js
```

## 文档

- `docs/HealthSurvey_项目介绍与用户使用指南.md`
- `docs/HealthSurvey_流程图与特色对比稿.md`
- `docs/录入助手模版.md`

## Release

Windows 与 macOS 安装包建议通过 GitHub Releases 发布，不建议直接提交到 Git 仓库。当前整理好的发布附件在上级整理目录的 `release-assets/v2.0.0/` 中。

## License

MIT
