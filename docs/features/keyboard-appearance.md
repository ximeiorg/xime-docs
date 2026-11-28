# 按键外观与彩色键盘

::: info 适用平台
**Android · 鸿蒙**。手机端键盘的单键外观定制，桌面版没有对应入口。
:::


> **版本要求**：v3.5.0+

Xime 支持在 `xime.custom.yaml` 里对单个按键设置圆角和背景。可以用它做彩色键盘、强调某个功能键，或者让按键跟随当前主题色。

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

## 半透明与顶部圆角（v3.6.0+）

> **版本要求**：v3.6.0+

除了单键改色，还能把整块键盘做成半透明、给顶部两角加圆角，并让键帽一起「玻璃化」。默认值等于「保持原样」，不配置时和旧版完全一样。

```yaml
keyboard:
  background:
    alpha: 58           # 底板不透明度（%），100 = 不透明
    alpha_dark: 74      # 暗色主题下的不透明度，不写则沿用 alpha
    blur_radius: 80     # 窗口模糊半径，0 = 不申请（见下方说明）
    corner_radius: 24   # 顶部两角圆角（dp），0 = 直角

  key:
    alpha: 62           # 键帽不透明度上限（%），100 = 不限制
    alpha_dark: 70      # 暗色主题下的上限
    rim: 1.0            # 键帽高光边强度（0-1），0 = 不画
```

### 几个容易踩的点

- **`alpha` 是「上限」，只压低不抬高**。浅色键帽（不透明）会被压到 `alpha`；暗色键帽本身是 `0x60FFFFFF`（38% 白），会按底板不透明度等比压低，不会被顶亮。所以暗色主题想更透就调 `alpha_dark`。
- **`rim` 只画左上两条边**（迎光），右下留空；这是玻璃和「塑料片」的区别。设 0 就是干净的半透明。
- **`corner_radius` 只圆顶部两角**，底部贴着屏幕边不做圆角；窗口底色会跟着一起圆，不会在四角露出方角色块。
- **`blur_radius` 多数机型不会真的模糊**：Android 的窗口背景模糊只对浮动窗口开放，输入法窗口拿不到，只有透明度与圆角生效。这个参数保留是为了将来系统放开。
- 半透明键帽上叠投影会显脏，玻璃效果下投影会自动关掉；不配玻璃时投影行为不变。

### 完整示例

仓库里提供了一份可直接导入的配置：[`config_examples/glass`](https://github.com/ximeiorg/Xime/tree/main/docs/config_examples/glass)。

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

仓库里提供了两份可直接导入的配置：

- [`config_examples/colorful`](https://github.com/ximeiorg/Xime/tree/main/docs/config_examples/colorful)：26 键中英文 + 数字面板的彩色键盘
- [`config_examples/theme_accent`](https://github.com/ximeiorg/Xime/tree/main/docs/config_examples/theme_accent)：按键跟随主题强调色

## 小提示

- 按键背景改色后，键面文字会根据背景亮度自动选择深色或浅色。
- 按键级圆角会同步应用到该键的阴影，不会出现「两种圆角叠在一起」。
- 如果只想强调个别键（空格、回车、退格），优先用主题色记号，这样切换主题时不会破坏整体配色。
