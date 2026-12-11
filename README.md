<img src="assets/icon.svg" width="64" height="64" alt="PokerAlpha Logo">

# PokerAlpha — 交易员的德州扑克互动训练系统

面向**零基础德州扑克初学者（尤其适合具备交易思维的用户）**的 Android 移动端训练 App。  
坚持 **「零门槛启蒙 + 以练带学 + 练学结合」**：告别枯燥长文和看不懂的术语墙，用交易员直觉秒懂规则与策略，在竖屏 6 人常规桌上边打边学、实时纠错。

---

## 核心特色

- **零基础启蒙营（第 0 阶段）**：从“一局怎么发牌、10 大牌型、6 大操作、高频黑话”4 个破冰关起步，纯小白也能零卡顿上手。
- **全局“点击即懂”术语气泡词典 + 大白话双语模式**：任意界面点击 `EV`、`河杀`、`按钮位 BTN`、`底池赔率` 等专业词，即刻弹出「人话解释 + 交易类比 + 1 秒牌例」。
- **14 关系统闯关路线**：融合本土实战教学体系（100BB 常规桌 + 剥削实战 + 本土 Limp/Ante 场景），采用「交互式微卡片 → 高频决策微题 → 专项 AI 牌桌」三步闭环。
- **竖屏 6-Max 实战牌桌 + 教练雷达 + 时光倒流（Rewind）**：内置 4 种鲜明性格 AI（紧弱岩石、跟注站、松凶疯狗、均衡鲨鱼）；打错关键决策或“靠运气赢了但负 EV 的牌”，立刻提示并支持一键倒回重打。
- **交易员双曲线复盘台**：同步追踪**实际筹码曲线（绿线）**与**理论 EV 曲线（蓝线）**，分离运气与实力，配合 6 维漏水诊断（Leak Finder）一键拉起弱点特训。
- **全离线 Android App**：基于 React + TypeScript + Vite + Capacitor 封装为标准 Android APK（同时支持 PWA 手机浏览器秒开体验）。

---

## 开发文档索引（接手必读）

> 新成员或协作者请按以下顺序阅读，5 分钟即可掌握全貌并开始开发：

1. **[产品需求文档 (docs/01-PRD.md)](./docs/01-PRD.md)**  
   用户画像、零基础 4 重破冰机制、完整 14 关闯关课程大纲（含每关卡片数/交易类比/实战达标）、界面与核心交互规格。
2. **[技术架构与工程规范 (docs/02-ARCHITECTURE.md)](./docs/02-ARCHITECTURE.md)**  
   方案 A 技术栈选型、纯 TS 扑克引擎与 UI 解耦的目录结构、不可变快照与 Rewind 原理、4 种性格 AI 与教练双曲线设计、Android Capacitor 打包流程。
3. **[核心数据模型与内容协议 (docs/03-DATA-SCHEMA.md)](./docs/03-DATA-SCHEMA.md)**  
   扑克引擎、术语词典（`{{term:id}}` 标记协议）、5 种交互式学习卡片、决策微题（Spot Drill）、复盘记录与本地存储的完整 TypeScript Schema。
4. **[分阶段开发计划与交接指南 (docs/04-ROADMAP.md)](./docs/04-ROADMAP.md)**  
   Phase 0 ～ Phase 5 里程碑任务清单、各阶段验收标准、防跑偏红线、以及新增关卡/术语的扩展指引。

---

## 快速运行与安卓 APK 打包

### 1. 本地运行与手机直接预览（PWA）
```bash
npm install
npm run dev -- --host   # 启动本地开发服务（同 Wi-Fi 下安卓手机浏览器直接访问并“添加到主屏幕”）
npm run test            # 运行核心扑克引擎、AI、教练与课程完整性测试（36 个用例）
npm run build           # 生成生产包与离线 PWA Service Worker
```

### 2. 打包为安卓 `.apk` 安装包
本项目已完成 Capacitor 原生安卓工程初始化（位于 `android/` 目录）：
- **方式 A（本地 Android Studio / Gradle）**：
  ```bash
  npm run cap:sync
  cd android && ./gradlew assembleDebug
  # 输出路径：android/app/build/outputs/apk/debug/app-debug.apk
  ```
- **方式 B（免本地安装 Android SDK · GitHub Actions 云打包）**：  
  仓库已内置 [.github/workflows/build-android-apk.yml](./.github/workflows/build-android-apk.yml)，推送到 GitHub 后自动运行测试、编译并上传可下载的 `PokerAlpha-Android-APK`。

---

## 当前项目状态

- **阶段**：✅ **V1 完整可玩版本（Phase 0 ～ Phase 5）已全部落地并验证通过**（36/36 单元测试通过，`tsc -b && vite build` 零报错，PWA 与 Capacitor `android/` 原生工程已同步就绪）。
