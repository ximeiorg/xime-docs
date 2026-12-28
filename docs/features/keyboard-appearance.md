# 按键外观与彩色键盘

::: info 适用平台
**Android · 鸿蒙**。手机端键盘的单键外观定制，桌面版没有对应入口。
:::


> **版本要求**：v3.5.0+；按键级文字色 `text_color` / `text_color_dark` 以及九键 / 笔画 / 手写配色自 v3.7.0 起支持；按键级自定义图标 `icon` 自 v3.8.0 起支持。

Xime 支持在 `xime.custom.yaml` 里对单个按键设置圆角、背景和文字颜色。可以用它做彩色键盘、强调某个功能键，或者让按键跟随当前主题色。v3.6.0 起还支持整机「玻璃键盘」效果，见文末。

## 快速开始

```yaml
metadata:
  app_name: Xime
  config_version: 1

keyboard:
  qwerty:
    keys:
      space:
        corner_radius: 22
        background: accent          # 跟随当前主题强调色
      enter:
        corner_radius: 16
        background: 0x9FEF86        # 固定色
        background_dark: 0x2F5A2F   # 暗色模式
        text_color: 0xFF102A12      # 亮色模式文字
        text_color_dark: 0xFFFFE082 # 暗色模式文字
      delete:
        background: special
```

保存到手机 `rime/xime.custom.yaml`，重新部署即可生效。

## 字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `corner_radius` | 整数 | 该键圆角（dp）；不写时沿用 `keyboard.key` 的键盘级 / 全局圆角 |
| `background` | 颜色 / 主题色记号 | 该键背景色；不写时沿用主题按键底色 |
| `background_dark` | 颜色 / 主题色记号 | 暗色模式背景；不写时若 `background` 是主题色记号，会自动取暗色主题对应色 |
| `text_color` | 颜色 / 主题色记号 | v3.7.0+，该键文字 / 图标的颜色；不写时按背景亮度自动选择深浅 |
| `text_color_dark` | 颜色 / 主题色记号 | v3.7.0+，暗色模式文字 / 图标颜色；不写时沿用 `text_color` |
| `icon` | 字符串 | v3.8.0+，自定义键面图标：相对 `rime/` 的图片路径（SVG / PNG / WebP / JPG）；缺失或加载失败回退内置图标，随键面文字色着色 |
| `sound` | 字符串 | v3.8.0+，该键按下时的音效：内置名 `standard` / `delete` / `space` / `enter`、`none` 静音，或相对 `rime/` 的自定义音频文件（单文件 ≤ 256 KB、≤ 2 秒）；缺失 / 超限 / 加载失败回退按键类型对应的内置音效 |

## 固定颜色

背景和文字色都可以直接写十六进制颜色：

```yaml
keyboard:
  qwerty:
    keys:
      q: { background: 0xFFFF8A80 }
      w: { background: 0x80FFB74D }              # 带透明度
      e: { background: 0xFFFFD54F, background_dark: 0xFFF57F17,
           text_color: 0xFF2B2100, text_color_dark: 0xFFFFF3C4 }
```

- `0xRRGGBB`：不透明颜色
- `0xAARRGGBB`：带透明度
- 只写 `background` 时，暗色模式沿用同一个颜色；需要单独指定就写 `background_dark`
- 文字色同理：只写 `text_color` 时暗色模式继续沿用这个颜色；两个都写可分别控制亮 / 暗模式

## 文字颜色（v3.7.0+）

给按键改了背景后，如果没有配置文字色，键面文字和图标会按**背景亮度自动选深 / 浅色**：相对亮度 `> 0.5` 用深色 `#202124`，否则用浅色 `#E8EAED`。

想自己控制前景色，写 `text_color` / `text_color_dark` 即可。显式文字色会覆盖自动结果，**即使背景偏暗也可以指定深色字**（反之亦然）；不写或值无法解析时才回退自动对比。

```yaml
keyboard:
  qwerty:
    keys:
      enter:
        background: 0xFF90CAF9
        background_dark: 0xFF1565C0
        text_color: 0xFF0D3B66       # 浅蓝底配深海军蓝
        text_color_dark: 0xFFFFE082  # 深蓝底配暖金黄
      delete:
        background: 0xFF37474F
        text_color: 0xFFE3F2FD       # 暗底浅字也可以任意指定色值
```

> 文字色会同时作用于该键的文字和图标。自动对比只是省心默认值，不保证符合所有配色需求；显式颜色由配置者自行把握可读性。

## 跟随主题色

如果写死颜色，用户切换主题后不会变化。把 `background` / `background_dark` 或 `text_color` / `text_color_dark` 写成主题色记号即可自动跟随：

| 记号 | 含义 |
|------|------|
| `accent` / `primary` | 主题强调色 |
| `special` | 特殊键底色（shift / 回车 / 退格等） |
| `key` | 普通键底色 |
| `keyboard` | 键盘背景色 |

```yaml
keyboard:
  qwerty:
    keys:
      space: { background: accent }
      enter: { background: primary }
      shift: { background: special }
      q: { background: key }
      comma: { background: keyboard }
```

- 大小写不敏感
- 可以带 `theme.` 前缀，例如 `theme.accent`
- 暗色模式下会自动取暗色主题的对应颜色；需要单独指定时再写 `background_dark` / `text_color_dark`

## 键帽背景图（v3.8.0+）

除了纯色键帽，还可以用 `keyboard.key.background_image` / `background_image_dark` 给全部键帽叠一张背景图（全局生效，路径相对 `rime/`）：

```yaml
keyboard:
  key:
    background_image: "themes/newyear/key.9.png"
    background_image_dark: "themes/newyear/key_dark.9.png"
```

- `.9.png` 为九宫格：1px 黑线标出拉伸区，固定角保持 1:1 物理像素，拉伸区随键宽/键高变化，最近邻采样不糊
- 不是 `.9.png` 时整图拉伸；未配置或加载失败回退纯色键帽
- **先铺纯色再叠图**：图片透明区域露出键帽底色，可保留普通键 / 功能键 / `?123` 回车等按键级配色；图片不透明时直接覆盖
- 按压 / 高亮时在图片上叠半透明遮罩；键帽阴影仍按按键底色计算
- 主键盘、数字 / 符号面板、九键 / 笔画左栏、手写键帽以及候选展开页左右栏都会使用该背景图
- 候选展开页底板会跟随主题的 `keyboard_background`（纯色 / 渐变 / 图片）；左右栏文字与图标使用键面文字色 `key_text_color`，候选文字使用 `candidate_text_color`，两者互不混用

> 字段与 `.9.png` 绘制规则详见 [键盘配置（新版）](keyboard-config-v2.md#键帽背景图-background-image-v3-8-0)。

## 自定义键面图标（v3.8.0+）

在对应键盘的 `keys.<id>` 下写 `icon`，可以替换该键的键面图标（相对 `rime/` 的 SVG / PNG / WebP / JPG）：

```yaml
keyboard:
  qwerty:
    keys:
      shift:
        icon: "themes/pixel/key_icons/shift.svg"
      delete:
        icon: "themes/pixel/key_icons/delete.svg"
      earth:
        icon: "themes/pixel/key_icons/globe.svg"
```

- 只对显示图标的按键生效：26 键 / 面板的 `shift`（含 `shift_left` / `shift_right`）、`delete`、`earth`、`symbol`、`emoji`、`voice`、`tab`、`cursor_left` / `cursor_right`、`back` / `back_right`，以及九键的 `earth` / `delete` / `clear`
- 图标随键面文字色着色（`text_color` / `text_color_dark`），不再需要额外指定 tint
- 文件缺失或加载失败会自动回退内置图标
- 只想改图标时只写 `icon` 即可，会保留该键原有的手势与宽度（见下方「只改外观，不丢手势」）
- 手势级图标名仍按 `tap.icon` / `label: "@xxx"` 配置（如 `language`、`mic`），见 [键盘配置（新版）](keyboard-config-v2.md)

## 玻璃键盘（v3.6.0+）

> **版本要求**：v3.6.0+

除了单键改色，还能把整块键盘做成「玻璃（半透明）效果」：调低底板与键帽的不透明度，透出背后的内容；键帽可加高光边，质感更立起。默认值等于「保持原样」，不配置时和旧版完全一样。

```yaml
keyboard:
  background:
    alpha: 58           # 底板不透明度（%），100 = 不透明
    alpha_dark: 74      # 暗色主题下的不透明度，不写则沿用 alpha
    blur_radius: 80     # 窗口模糊半径（0-150），0 = 不申请（见下方说明）
    corner_radius: 24   # 底板顶部两角圆角（dp），0 = 直角，上限 96

  key:
    alpha: 62           # 键帽不透明度上限（%），100 = 不限制
    alpha_dark: 70      # 暗色主题下的上限
    rim: 1.0            # 键帽高光边强度（0-1），0 = 不画
```

### 字段说明

| 字段 | 说明 |
|------|------|
| `background.alpha` / `alpha_dark` | 键盘底板最终不透明度；对主题的纯色 / 渐变 / 图片背景一律生效，调小才会透出后面的内容 |
| `background.blur_radius` | 窗口模糊半径（0-150）；需要 Android 12+ 且系统允许窗口模糊，多数机型不会真的模糊（见下） |
| `background.corner_radius` | 底板顶部两角圆角；底部贴着屏幕边不做圆角，窗口底色会跟着一起圆，不会在四角露出方角色块 |
| `key.alpha` / `alpha_dark` | 键帽不透明度**上限**，只压低不抬高：浅色键帽被压到该值；暗色键帽本身是 `0x60FFFFFF`（38% 白），按底板不透明度等比压低，不会被顶亮 |
| `key.rim` | 键帽高光边强度（0-1）；光走上下两条边（顶边亮、底边是余光），左右两条边留空，玻璃键帽靠它立起质感 |

### 注意

- **玻璃效果 = 调小 alpha**：想要模糊再给 `blur_radius`。注意系统只把「窗口背景模糊」给浮动窗口，输入法窗口类型在 AOSP 与各家 ROM 上都拿不到，所以**多数机型上这个值不会真的产生模糊**，实际生效的是透明度与圆角；这个参数保留是为了将来系统放开
- **退回不透明**：系统关闭窗口模糊（省电模式 / 开发者选项 / 机型不支持）时，整体退回不透明
- **玻璃态不画阴影**：`key.alpha` / `alpha_dark` 小于 100 时按键阴影自动关闭，避免实心投影从半透明键帽里透出来、下沿发脏；不配玻璃时投影行为不变
- 暗色底板透出亮内容更容易发脏，`alpha_dark` 通常要比 `alpha` 高一些

## 只改外观，不丢手势

`keys.<id>` 原本是「整键替换」。为了避免彩色键盘把点按、上滑数字、长按候选弄丢，现在有两条规则：

- **只写外观字段 `corner_radius` / `background` / `background_dark` / `text_color` / `text_color_dark` / `sound` / `icon`**（`sound` / `icon` 为 v3.8.0+）：保留该键原有的 `tap` / `swipe_*` / `long_press` / `width`
- **同时写了任一行为字段**（`tap` / `swipe_*` / `long_press` / `width`）：仍按整键替换，未写的手势不会继承默认值

```yaml
# 只改颜色：q 的上滑数字、长按候选都保留
q: { background: accent, text_color: 0xFF202124 }

# 改了手势：整键替换，需要把要保留的手势一并写上
q: { tap: "q", swipe_up: "1", background: accent }
```

## 作用范围

| 键盘 | 背景 / 文字颜色 | 按键级圆角 |
|------|------------------|------------|
| 26 键全键盘（中文 / 英文） | ✅ | ✅ |
| 数字面板 | ✅ | ✅ |
| 常用符号面板 | ✅ | ✅ |
| 九键 T9 | ✅ v3.7.0+ | 沿用键盘级圆角 |
| 笔画 | ✅ v3.7.0+ | 沿用键盘级圆角 |
| 手写 | ✅ v3.7.0+ | ✅ |

九键、笔画、手写支持 `background` / `background_dark` / `text_color` / `text_color_dark`；它们的 `keys.<id>` 配置和各布局键 id 见 [键盘配置（新版）](keyboard-config-v2.md)。九键的 `candidates`、笔画的 `side_symbols` 也可以单独设色。

## 完整示例

仓库里提供了三份可直接导入的配置：

- [`config_examples/colorful`](https://github.com/ximeiorg/Xime/tree/main/docs/config_examples/colorful)：斜向彩虹彩色键盘，覆盖全键盘、九键、笔画、手写、数字与常用符号面板
- [`config_examples/theme_accent`](https://github.com/ximeiorg/Xime/tree/main/docs/config_examples/theme_accent)：按键跟随主题强调色
- [`config_examples/glass`](https://github.com/ximeiorg/Xime/tree/main/docs/config_examples/glass)：玻璃（半透明）键盘

这份 **斜向彩虹渐变** 让 `q-a-z`、`w-s-x`、`e-d-c` … 每条斜带共用一个色相，从珊瑚红一路过渡到玫红；同一份配置同时提供亮 / 暗两套色带和显式文字色，可直接导入或作为自定义配色的起点。

### colorful 实机效果

<table>
  <tr>
    <td align="center"><img src="/Screenshot/colorful_full_light.png" width="240"><br><sub>26 键 · 亮色斜向彩虹</sub></td>
    <td align="center"><img src="/Screenshot/colorful_full_dark.png" width="240"><br><sub>26 键 · 暗色斜向彩虹</sub></td>
    <td align="center"><img src="/Screenshot/colorful_t9_dark.png" width="240"><br><sub>九键 · 暗色</sub></td>
    <td align="center"><img src="/Screenshot/colorful_symbols_dark.png" width="240"><br><sub>常用符号面板 · 暗色</sub></td>
  </tr>
</table>

## 小提示

- 按键背景改色后，未配置文字色时键面文字会根据背景亮度自动选择深色或浅色；需要固定或反向搭配时用 `text_color` / `text_color_dark`。
- 按键级圆角会同步应用到该键的阴影，不会出现「两种圆角叠在一起」。
- 如果只想强调个别键（空格、回车、退格），优先用主题色记号，这样切换主题时不会破坏整体配色。
