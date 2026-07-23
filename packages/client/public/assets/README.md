# 🎮 3D模型资源指南

这里是获取免费高质量低多边形3D模型的完整指南！

---

## 🌟 推荐资源网站

### 1. Mixamo (最推荐！)
**网址:** https://www.mixamo.com/
**特点:**
- 完全免费（需要Adobe账号）
- 1000+ 预绑定角色
- 2000+ 现成动画（Idle, Walk, Attack, Death等）
- 可以上传自己的模型自动绑定
- 直接下载GLTF/GLB格式

**使用步骤:**
1. 去 https://www.mixamo.com/
2. 用Adobe账号登录
3. 在"Characters"标签选择一个角色
4. 在"Animations"标签选择需要的动画
5. 点击"Download"，格式选"FBX for Unity"或者"GLB"
6. 用Blender合并多个动画到一个文件

---

### 2. Kenney.nl
**网址:** https://kenney.nl/assets
**特点:**
- 完全免费 (CC0协议)
- 简约像素风格
- 适合快速原型
- 包含角色、道具、环境

**推荐包:**
- "Pixel Characters" - 像素角色
- "Mini Dungeon" - 地牢主题
- "RPG Pack" - RPG道具

---

### 3. Sketchfab
**网址:** https://sketchfab.com/
**特点:**
- 海量模型库
- 筛选"Free"和"Downloadable"
- 很多CC协议的模型
- 可以直接下载GLB格式

**搜索关键词:**
- "low poly character"
- "fantasy rpg"
- "pixel art 3d"
- "stylized character"

---

### 4. itch.io
**网址:** https://itch.io/game-assets/free/tag-3d
**特点:**
- 游戏开发者社区
- 很多$1-$5的便宜资源包
- 有些免费的优质资源

**推荐:**
- "Stylized RPG Characters"
- "Low Poly Fantasy Units"
- "Pixel Art 3D Pack"

---

### 5. Poly Pizza
**网址:** https://poly.pizza/
**特点:**
- 专门收集免费低多边形模型
- 直接下载GLB
- 适合Q版风格

---

## 📁 文件结构

把你的模型放在这个文件夹结构：

```
packages/client/public/assets/models/
├── human_warrior.glb
├── human_archer.glb
├── human_mage.glb
├── human_healer.glb
├── human_tank.glb
├── human_assassin.glb
├── elf_warrior.glb
├── elf_archer.glb
├── elf_mage.glb
├── elf_healer.glb
├── elf_tank.glb
├── elf_assassin.glb
├── orc_warrior.glb
├── orc_archer.glb
├── orc_mage.glb
├── orc_healer.glb
├── orc_tank.glb
├── orc_assassin.glb
├── undead_warrior.glb
├── undead_archer.glb
├── undead_mage.glb
├── undead_healer.glb
├── undead_tank.glb
├── undead_assassin.glb
├── beast_warrior.glb
├── beast_archer.glb
├── beast_mage.glb
├── beast_healer.glb
├── beast_tank.glb
├── beast_assassin.glb
├── dragon_warrior.glb
└── phoenix_mage.glb
```

---

## 🛠️ Blender导入导出流程

### 1. 下载并安装Blender
https://www.blender.org/download/

### 2. 导入模型
- File > Import > FBX (.fbx) 或者 GLTF 2.0 (.gltf/.glb)
- 选择下载的文件

### 3. 清理和调整
- 删除不需要的对象（相机、灯光等）
- 选中模型，在Transform面板调整Scale
- 建议整体缩放到约1.0-2.0单位高

### 4. 导出GLB
- File > Export > GLTF 2.0 (.gltf/.glb)
- 选择格式: GLB
- 勾选:
  ✓ Selection Only
  ✓ Apply Modifiers
  ✓ Include Animations (如果有动画)

### 5. 放入项目
- 保存到 `packages/client/public/assets/models/`
- 命名格式: `race_class.glb` (例如: `human_warrior.glb`)

---

## ⚙️ 配置模型参数

在 `AssetManager.ts` 中调整配置：

```typescript
human_warrior: {
  modelPath: '/assets/models/human_warrior.glb',
  scale: 0.8,          // 调整大小
  yOffset: 0,          // 调整高度
  animationClips: {
    idle: 'Idle',      // 对应GLB文件中的动画名
    walk: 'Walk',
    attack: 'Attack',
    death: 'Death'
  }
}
```

---

## 🎨 风格建议

对于你的自走棋游戏，推荐：

- **低多边形** (Low Poly): 面数少，性能好，风格统一
- **Q版/卡通**: 大头矮胖，符合Supercell风格
- **像素纹理**: 16x16或32x32像素，复古风格
- **鲜明颜色**: 高饱和度，容易区分

---

## 🚀 快速开始（不需要自己找模型）

如果你想先试试，可以用以下几个免费资源：

1. **Kenney Character Pack**
   https://kenney.nl/assets/mini-characters
   免费，简约风格，直接下载FBX格式

2. **Sketchfab搜索**
   搜"stylized low poly human free download"
   可以找到很多免费的

3. **Mixamo 快速**
   直接用Mixamo自带的角色，5分钟搞定！

---

## 💡 提示

- 找不到对应种族/职业的模型？
  → 用相似的代替，或者只用程序化模型
- 模型太大/太小？
  → 在AssetManager中调整scale参数
- 模型位置不对？
  → 调整yOffset参数
- 想看当前的动画名？
  → 用Blender打开，在Animation面板看

有问题随时问！祝你找到合适的模型！🎮
