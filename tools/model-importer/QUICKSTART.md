# 🚀 5分钟快速开始

不想看长文档？按照这个走！

---

## 方法1: Mixamo（最推荐！）

1. **打开网站**
   https://www.mixamo.com

2. **选角色**
   - 点击Characters标签
   - 挑一个喜欢的（比如"Peasant Man"、"Hero Knight"）

3. **选动画**
   - 搜索"idle" → 选一个Idle动画
   - 搜索"attack" → 选一个Attack动画
   - 搜索"walk" → 选一个Walk动画
   - 搜索"death" → 选一个Death动画

4. **下载**
   - 点击Download
   - 格式选: FBX Binary或者GLB

5. **用Blender导出**
   - 下载Blender: https://www.blender.org/
   - File → Import → 选你下载的文件
   - File → Export → GLTF 2.0
   - 格式选: GLB
   - 保存到: `packages/client/public/assets/models/human_warrior.glb`

6. **运行游戏看效果！**
   `npm run dev`

---

## 方法2: Kenney（全自动！）

```bash
cd tools/model-importer
./setup.sh        # 或者 setup.bat (Windows)
node download-kenney.js
```

模型会下载到 `downloads/kenney/`

然后用Blender调整大小，导出GLB到正确位置。

---

## 方法3: 用程序化模型（最简单！）

你**不需要做任何事**！程序模型已经很好看了！

直接运行游戏就能看到Q版Clash风格的角色。

有时间了再换外部模型也不迟。

---

## ✅ 检查列表

- [ ] 开发服务器在运行: http://localhost:3000
- [ ] 买几个棋子放到棋盘
- [ ] 观察一下效果
- [ ] 满意？那就够了！
- [ ] 不满意？再试试外部模型

---

## 💡 提示

- **不需要所有模型都有**
  - 有几个喜欢的角色就行
  - 其他的用程序化模型

- **先试试游戏**
  - 看看现在的效果
  - 再决定要不要换

- **命名很重要**
  - `human_warrior.glb` ✅
  - `model1.glb` ❌
