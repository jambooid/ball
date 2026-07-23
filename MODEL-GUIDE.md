# 🎮 模型添加完全指南

---

## 🎯 0. 先看看现在的效果！

**你什么都不需要做！** 程序生成的模型已经很好看了！

```bash
npm run dev
```

打开 http://localhost:3000 看看Q版角色吧。

满意？那就这样用了！

---

## 📦 1. 如果你想加外部模型

### 第一步：获取模型

**最简单方法 - Mixamo（推荐）**:

1. 打开 https://www.mixamo.com
2. 注册/登录 Adobe 账号（免费）
3. 在 Characters 标签选角色
4. 在 Animations 标签选动画
   - Idle (待机)
   - Walk (走路)
   - Attack (攻击)
   - Death (死亡)
5. 点击 Download → 格式选 FBX
6. 下载后解压

### 第二步：用Blender转换

1. 下载 Blender: https://www.blender.org/
2. 打开 Blender
3. 删除场景里的东西（按 A 全选，X 删除）
4. File → Import → FBX → 选你下载的文件
5. 调整模型大小（按 S 缩放）
6. File → Export → GLTF 2.0
7. 格式选 GLB
8. 保存到: `packages/client/public/assets/models/human_warrior.glb`

### 第三步：配置（可选）

编辑 `packages/client/src/board3d/AssetManager.ts`

```typescript
human_warrior: {
  modelPath: '/assets/models/human_warrior.glb',
  scale: 0.8,      // 调整大小
  yOffset: 0,       // 调整高度
  animationClips: { idle: 'Idle', walk: 'Walk', attack: 'Attack', death: 'Death' }
}
```

---

## 📝 命名规范

把模型文件放在这里:
`packages/client/public/assets/models/`

文件名:

```
human_warrior.glb      ← 人类战士
human_archer.glb       ← 人类弓箭手
human_mage.glb         ← 人类法师
human_healer.glb       ← 人类治疗
human_tank.glb         ← 人类坦克
human_assassin.glb     ← 人类刺客

elf_warrior.glb        ← 精灵战士
elf_archer.glb         ← 精灵弓箭手
elf_mage.glb           ← 精灵法师
elf_healer.glb         ← 精灵治疗
elf_tank.glb           ← 精灵坦克
elf_assassin.glb       ← 精灵刺客

orc_warrior.glb        ← 兽人战士
orc_archer.glb         ← 兽人弓箭手
orc_mage.glb           ← 兽人法师
orc_healer.glb         ← 兽人治疗
orc_tank.glb           ← 兽人坦克
orc_assassin.glb       ← 兽人刺客

undead_warrior.glb     ← 亡灵战士
undead_archer.glb      ← 亡灵弓箭手
undead_mage.glb        ← 亡灵法师
undead_healer.glb      ← 亡灵治疗
undead_tank.glb        ← 亡灵坦克
undead_assassin.glb    ← 亡灵刺客

beast_warrior.glb      ← 野兽战士
beast_archer.glb       ← 野兽弓箭手
beast_mage.glb         ← 野兽法师
beast_healer.glb       ← 野兽治疗
beast_tank.glb         ← 野兽坦克
beast_assassin.glb     ← 野兽刺客

dragon_warrior.glb     ← 龙骑士
phoenix_mage.glb       ← 凤凰法师
```

---

## 💡 重要提示

1. **不需要全部添加**
   - 有几个喜欢的就行
   - 其余的自动用程序模型

2. **找不到外部模型也没关系**
   - 程序模型会自动顶上
   - 效果依然很好看！

3. **Mixamo动画**
   - 可以先下载不带动画的
   - 之后再单独下载动画

4. **测试技巧**
   - 先做一个 `human_warrior.glb`
   - 进游戏看看效果
   - 好了再继续做其他的

---

## 🎮 完整工作流示例

```bash
# 1. 启动游戏先看看现在的效果
npm run dev

# 2. 满意？那就继续玩！
#    不满意？继续下面...

# 3. 去Mixamo下载
#    https://www.mixamo.com

# 4. 用Blender转换并保存到
#    packages/client/public/assets/models/human_warrior.glb

# 5. 再启动游戏看看！
npm run dev
```

---

## ❓ 常见问题

**Q: 下载的模型太大/太小？**
A: 调整 AssetManager.ts 里的 scale 参数

**Q: 模型太高/太低？**
A: 调整 yOffset 参数

**Q: 找不到对应种族/职业的模型？**
A: 用相似的代替，或者不用！程序模型会自动上

**Q: 动画不播放？**
A: 确认动画名称正确，或者暂时只用程序模型（也有动画！）
