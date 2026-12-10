# 按键外观与彩色键盘

::: info 适用平台
**Android · 鸿蒙**。手机端键盘的单键外观定制，桌面版没有对应入口。
:::


> **版本要求**：v3.5.0+

Xime 支持在 `xime.custom.yaml` 里对单个按键设置圆角和背景。可以用它做彩色键盘、强调某个功能键，或者让按键跟随当前主题色。v3.6.0 起还支持整机「玻璃键盘」效果，见文末。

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

## 固定颜色

`background` / `background_dark` 可以直接写十六进制颜色：

```yaml
keyboard:
  qwerty:
    keys:
      q: { background: 0xFFFF8A80 }
      w: { background: 0x80FFB74D }              # 带透明度
      e: { background: 0xFFFFD54F, background_dark: 0xFFF57F17 }
```

- `0xRRGGBB`：不透明颜色
- `0xAARRGGBB`：带透明度
- 只写 `background` 时，暗色模式沿用同一个颜色；需要单独指定就写 `background_dark`

## 跟随主题色

如果写死颜色，用户切换主题后不会变化。把 `background` 写成主题色记号即可自动跟随：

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
- 暗色模式下会自动取暗色主题的对应颜色；需要单独指定时再写 `background_dark`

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

- **只写 `corner_radius` / `background` / `background_dark`**：保留该键原有的 `tap` / `swipe_*` / `long_press` / `width`
- **同时写了任一行为字段**（`tap` / `swipe_*` / `long_press` / `width`）：仍按整键替换，未写的手势不会继承默认值

```yaml
# 只改颜色：q 的上滑数字、长按候选都保留
q: { background: accent }

# 改了手势：整键替换，需要把要保留的手势一并写上
q: { tap: "q", swipe_up: "1", background: accent }
```

## 作用范围

| 键盘 | 是否支持 |
|------|----------|
| 26 键全键盘（中文 / 英文） | ✅ |
| 数字面板 | ✅ |
| 常用符号面板 | ✅ |
| 九键 T9 | ❌ |
| 笔画 | ❌ |
| 手写 | ❌ |

## 完整示例

仓库里提供了三份可直接导入的配置：

- [`config_examples/colorful`](https://github.com/ximeiorg/Xime/tree/main/docs/config_examples/colorful)：26 键中英文 + 数字面板的彩色键盘
- [`config_examples/theme_accent`](https://github.com/ximeiorg/Xime/tree/main/docs/config_examples/theme_accent)：按键跟随主题强调色
- [`config_examples/glass`](https://github.com/ximeiorg/Xime/tree/main/docs/config_examples/glass)：玻璃（半透明）键盘

## 小提示

- 按键背景改色后，键面文字会根据背景亮度自动选择深色或浅色。
- 按键级圆角会同步应用到该键的阴影，不会出现「两种圆角叠在一起」。
- 如果只想强调个别键（空格、回车、退格），优先用主题色记号，这样切换主题时不会破坏整体配色。
