# AI 精灵生成管线 — 设计文档

**日期**: 2026-06-18  
**状态**: 已批准  
**目标**: 一键生成/替换全部32个单位精灵图，使用 Pollinations.ai 免费 AI 图像接口

---

## 1. 目标

- 一条命令生成全部 32 个单位的卡通 Q 版精灵图（128×128）
- 零成本、无需 API Key、开箱即用
- 生成结果直接覆盖 `packages/client/public/assets/units/` 下现有 PNG
- 与现有 `UnitSprite.ts` PNG 加载/缓存系统无缝对接——零代码改动

## 2. 架构

```
npm run gen-sprites              # 一键生成全部 32 个
npm run gen-sprites -- human     # 只生成 human 种族 (6个)
npm run gen-sprites -- --dry     # 预览 prompt，不实际请求
npm run gen-sprites -- --force   # 强制覆盖已有文件
```

```
┌──────────────────────────────────────────────────────────┐
│  scripts/gen-sprites.mjs                                 │
│                                                          │
│  ┌────────────────┐    ┌──────────────┐    ┌──────────┐ │
│  │ sprite-prompts │───▶│ Pollinations │───▶│ assets/  │ │
│  │ .json (模板)   │    │ .ai HTTP GET │    │ units/   │ │
│  └────────────────┘    └──────────────┘    └──────────┘ │
│                                                          │
│  流程: 读prompt → 拼URL → GET下载 → 写入PNG → 刷新即生效│
└──────────────────────────────────────────────────────────┘
```

## 3. 文件清单

| 文件 | 作用 |
|------|------|
| `scripts/sprite-prompts.json` | 32 个单位的英文 prompt + 共享风格前缀 |
| `scripts/gen-sprites.mjs` | 生成脚本：读 prompt → 调 API → 下载 → 写入 |
| `packages/client/public/assets/units/` | 输出目标（现有目录，不动结构） |
| `package.json` | 新增 `"gen-sprites"` 脚本入口 |

## 4. 组件设计

### 4.1 Prompt 模板 — `scripts/sprite-prompts.json`

```json
{
  "stylePrefix": "chibi cute cartoon character, Clash Royale style, game sprite, 128x128, clean solid background, vibrant colors, full body portrait",

  "units": {
    "human_warrior": "a brave knight in shining blue plate armor, holding a longsword, blonde hair, confident smile",
    "human_archer": "a skilled ranger with a longbow, blue leather armor, keen eyes, arrow ready",
    "human_mage": "a young sorceress in flowing blue robes, casting a spell, arcane energy in hand",
    "human_healer": "a gentle cleric in white-blue robes, holding a glowing staff, warm smile, healing aura",
    "human_tank": "a sturdy paladin in heavy blue armor, tower shield, hammer, protective stance",
    "human_assassin": "a sneaky spy in dark blue cloak, twin daggers, shadowy hood, mysterious grin",

    "elf_warrior": "a graceful elf blade dancer in green leaf armor, dual curved swords, long silver hair",
    "elf_archer": "a nimble elf sniper with ornate longbow, green hooded cloak, pointy ears, sharp eyes",
    "elf_mage": "a nature druid in green robes, antler headdress, vines swirling, forest magic",
    "elf_healer": "a serene elf priestess in white-green dress, floating nature orbs, gentle healing light",
    "elf_tank": "a sturdy elf warden in bark armor, nature shield, ancient tree guardian",
    "elf_assassin": "a shadow elf in dark green cloak, curved dagger, silent step, half face visible",

    "undead_warrior": "a spooky cute death knight, dark plate armor, glowing blue eyes, cursed runesword",
    "undead_archer": "a skeleton bone archer, floating ribs, flaming arrows, grinning skull face",
    "undead_mage": "a cute floating lich, oversized purple robes, skull staff, ethereal glow",
    "undead_healer": "a ghostly necromancer healer, dark purple cloak, healing shadow energy, wispy form",
    "undead_tank": "a patchwork abomination, stitched body, big club, clumsy but lovable monster",
    "undead_assassin": "a wraith assassin, transparent purple body, scythe-like blade, floating, eerie smile",

    "orc_warrior": "a fierce cute orc berserker, red war paint, massive axe, tusked grin, muscular",
    "orc_archer": "a red orc spear thrower, tribal tattoos, multiple javelins, battle cry pose",
    "orc_mage": "a tribal orc shaman, red feather headdress, bone staff, crackling red lightning",
    "orc_healer": "a quirky orc witch doctor, red tribal mask, bubbling potion, voodoo charms",
    "orc_tank": "a massive orc warlord, red iron armor, giant spiked shield, battle scars, imposing",
    "orc_assassin": "a sneaky orc stalker, red war paint stripes, jagged dagger, crouching ready to pounce",

    "beast_warrior": "a fierce werewolf warrior, orange-brown fur, claws out, full moon behind, howling pose",
    "beast_archer": "a hawk-eyed eagle archer beastkin, orange feathers, sharp beak, bow drawn, wings spread",
    "beast_mage": "a storm caller beast shaman, orange lightning around paws, wolf-like, swirling wind",
    "beast_healer": "a gentle forest nymph, orange autumn leaves, deer antlers, healing water in cupped hands",
    "beast_tank": "a huge bear tank, brown-orange fur, honey jar on back, standing on hind legs, protective",
    "beast_assassin": "a sleek panther prowler, dark orange spots, low crouch, glowing eyes, sharp claws",

    "dragon_warrior": "an adorable baby dragon knight, red scales, tiny sword and shield, wings spread, playful",
    "phoenix_mage": "a cute phoenix chick mage, fiery orange-red feathers, tiny flame wings, sparkly eyes"
  }
}
```

用户只需编辑这个 JSON 文件来调整任意单位的描述，改完重新运行即可。

### 4.2 生成脚本 — `scripts/gen-sprites.mjs`

**核心逻辑 (伪代码)**:

```
main(args):
  prompts = read("scripts/sprite-prompts.json")
  units = filterByRace(prompts.units, args.race)
  
  for each (id, prompt) in units:
    if file exists and not --force: skip
    if --dry: print prompt, skip
    
    fullPrompt = prompts.stylePrefix + ", " + prompt
    url = "https://image.pollinations.ai/prompt/" + encode(fullPrompt)
            + "?width=128&height=128&model=flux&nologo=true"
    
    try up to 3 times:
      imageData = fetch(url)
      write("packages/client/public/assets/units/" + id + ".png", imageData)
      print "[N/32] id ✓"
      break
    on fail:
      print "[N/32] id ✗ (retrying...)"
    
    sleep(2s)  // 限流友好
```

**参数解析**:
- 位置参数: `race` 过滤器 (可选，如 `human`, `elf`, `undead`, `orc`, `beast`)
- `--dry`: 只打印 prompt，不发起请求
- `--force`: 强制覆盖已存在的图片（默认跳过）
- `--concurrency N`: 并发数（默认 3）
- `--delay N`: 请求间隔毫秒（默认 2000）

**错误处理**:
- 网络超时 → 重试最多 3 次，每次间隔递增
- HTTP 非 200 → 打印状态码，跳过该单位
- 写入失败 → 打印路径错误，不中断脚本
- 最终汇总: "27/32 generated, 2 skipped, 3 failed"

### 4.3 package.json 入口

```json
"scripts": {
  "gen-sprites": "node scripts/gen-sprites.mjs"
}
```

## 5. 数据流

```
用户运行 npm run gen-sprites
        │
        ▼
  读取 sprite-prompts.json
        │
        ▼
  拼接完整 prompt (stylePrefix + unit prompt)
        │
        ▼
  URL-encode → Pollinations.ai GET
        │
        ▼
  接收 PNG 二进制数据
        │
        ▼
  写入 packages/client/public/assets/units/{id}.png
        │
        ▼
  浏览器刷新 → UnitSprite.ts 加载新 PNG → 显示新精灵
```

整个过程中 `UnitSprite.ts` 的 `loadSpriteCanvas()`、`generateFallback()`、缓存逻辑完全不动。

## 6. 测试策略

- **`--dry` 模式验证**: 运行 `npm run gen-sprites -- --dry` 确认所有 32 个 prompt 正确拼接
- **单种族验证**: `npm run gen-sprites human` 只生成 6 张，快速确认效果
- **全量验证**: 运行 `npm run verify` 确保新 PNG 不破坏现有加载逻辑
- **回滚**: `git checkout -- packages/client/public/assets/units/` 即可恢复之前的精灵图

## 7. 风险与缓解

| 风险 | 缓解 |
|------|------|
| Pollinations.ai 不稳定/不可用 | 失败单位自动跳过，不影响已有文件；脚本提示失败的 id 列表 |
| 风格不一致（同一 prompt 多次生成不同） | 风格前缀统一；逐个手动调整 prompt 迭代 |
| 免费接口限流 | 并发 3 + 间隔 2s；也可增加间隔到 5s |
| PNG 尺寸不是精确 128×128 | Pollinations `width/height` 参数约束；后续可加 sharp 裁剪 |
| PNG 有白色背景而非透明 | 目前 `UnitSprite.ts` 直接绘制，无透明需求；将来可加 background remover 处理 |

## 8. 未来扩展

本管线设计为单一职责（生成单位精灵），后续的自然扩展点：

- **UI 装饰生成**: 新增 `scripts/gen-ui-assets.mjs`，同样的模式复用于背景/按钮/面板
- **棋盘纹理**: 六角格纹理可用程序化生成（canvas）而非 AI
- **特效粒子**: 简单的粒子精灵可用 canvas 绘制，复杂特效可复用同一 Pollinations 接口
- **切换后端**: 如需更高质量，在 `gen-sprites.mjs` 中增加 Replicate 后端分支，prompt 文件复用不变

---

## 批准记录

- 2026-06-18: 用户批准设计，进入实现计划阶段
