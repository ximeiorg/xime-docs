# 工具栏自定义

::: info 适用平台
**Android · 鸿蒙**。候选栏工具栏是手机端的能力，桌面版没有对应入口。
:::


工具栏位于候选栏右侧，显示常用功能的快捷按钮。Xime 支持自定义工具栏按钮布局，让用户将最常用的功能放在触手可及的位置。

## 功能特性

- **自定义按钮** - 点按圆形图标切换按钮的显示 / 隐藏
- **实时预览** - 定制界面顶部实时预览当前已选按钮
- **分页显示** - 按钮多于 8 个时分页，底部圆点指示，左右滑动翻页
- **按压反馈** - 按钮按压状态背景色和透明度反馈
- **主题适配** - 自动适配深色/浅色主题

## 可选的工具栏按钮

| 按钮 | 功能 |
|------|------|
| 表情 | 打开表情面板 |
| 剪贴板 | 打开剪贴板历史记录 |
| 方案选择 | 切换输入方案 |
| 快捷发送 | 打开快捷发送内容 |
| 符号 | 打开符号面板 |
| 悬浮 | 切换悬浮键盘模式 |
| 全选 | 全选输入框内容 |
| 撤销 | 撤销输入框的上一步操作（相当于 Ctrl+Z，v3.6.0+） |
| 重做 | 重做输入框刚撤销的操作（相当于 Ctrl+Shift+Z，v3.6.0+） |
| 复制 | 复制选中内容 |
| 粘贴 | 粘贴剪贴板内容 |
| 段首 | 光标移到段首 |
| 段尾 | 光标移到段尾 |
| 手写找字 | 手写查询对应编码（需已安装手写模型） |
| 编辑 | 打开编辑面板 |
| 语音 | 语音输入（需已启用语音转文本） |
| 方案开关状态 | 显示 / 隐藏当前方案的可切换状态（如五笔拼音混输、简入繁出等） |
| 收起键盘 | 收起键盘的按钮 |

> 「手写找字」「语音」按可用性显示：未安装手写模型 / 未启用语音转文本时，定制列表里不会出现这两个按钮。

部分插件也可向工具栏注册按钮（如打开插件面板），随插件安装出现。

## 自定义方法

1. 点击键盘上的 Logo 按钮打开功能菜单
2. 点击「定制工具栏」
3. 在定制界面中，点按圆形图标即可切换按钮的显示 / 隐藏（右上角实时预览已选按钮）
4. 按钮多于 8 个时左右滑动翻页
5. 点击左上角「确定」保存并退出

## 分页显示

当按钮较多时，定制界面会自动分页：

- **竖屏模式** - 每页最多显示 8 个按钮，底部显示圆点分页指示器
- **横屏模式** - 使用单行多列布局，充分利用横向空间
- **滑动翻页** - 在按钮区域左右滑动可切换页面


## 自定义候选栏 logo 与工具栏图标（v3.8.0+）

在 `xime.custom.yaml` 顶层写 `candidate_bar_icons`，可以替换候选栏左侧 logo 与工具栏图标（与主题配色里的候选栏底色分开）：

```yaml
candidate_bar_icons:
  logo: "themes/newyear/logo.svg"          # 亮色 logo
  logo_dark: "themes/newyear/logo_dark.svg" # 暗色 logo（可选，不写沿用 logo）
  logo_background: false                   # 是否给 logo 套圆形按钮底（默认 false）
  toolbar_icon_tint: true                  # 外部图标用主题候选文字色着色（默认 false，保留原图颜色）
  toolbar_icons:
    emoji: "themes/newyear/toolbar_icons/emoji.svg"
    clipboard: "themes/newyear/toolbar_icons/clipboard.svg"
    hide_keyboard: "themes/newyear/toolbar_icons/hide_keyboard.svg"
  toolbar_icons_dark:                      # 暗色模式单独替换（可选，按 id 覆盖）
    emoji: "themes/newyear/toolbar_icons/emoji_dark.svg"
```

| 字段 | 说明 |
|------|------|
| `logo` / `logo_dark` | 候选栏左侧 logo；固定高度 22dp，宽度按原图比例且最多为高度 2.5 倍（55dp）；缺失或加载失败回退内置 logo |
| `logo_background` | `true` 时把自定义 logo 放在圆形按钮底上；默认透明无底 |
| `toolbar_icon_tint` | `true` 时用主题候选文字色给图标着色（适合单色线性 SVG）；默认 `false` 原样显示 |
| `toolbar_icons` / `toolbar_icons_dark` | 按按钮 id 覆盖图标；单个图标缺失 / 加载失败自动回退内置图标 |

支持的工具栏按钮 id：

`emoji`、`clipboard`、`schema`、`switches`、`quick_phrase`、`symbol`、`float`、`select_all`、`undo`、`redo`、`copy`、`paste`、`home`、`end`、`handwriting_lookup`、`edit`、`voice`、`hide_keyboard`（收起键盘图标）。资源路径规则与主题背景图一致：相对 `rime/` 目录（如 `themes/xxx/logo.svg`），支持 SVG / PNG / WebP / JPG。

> 旧版本会忽略 `candidate_bar_icons` 段，不影响既有配置。
