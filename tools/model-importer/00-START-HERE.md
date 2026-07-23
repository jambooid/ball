# 🎮 从这里开始！

## 最简单的方法：先玩游戏！

你不需要下载任何东西！我们的程序模型已经很好看了！

```bash
# 回到项目根目录
cd ../../

# 启动游戏
npm run dev
```

然后打开浏览器: http://localhost:3000

玩一会儿，看看现在的Q版角色是不是已经够好了！

---

## 如果你想换外部模型

### 方案A: Mixamo（最推荐）

1. 打开 https://www.mixamo.com
2. 登录/注册Adobe账号（免费）
3. 选一个角色
4. 选动画: Idle, Walk, Attack, Death
5. 下载 FBX 格式
6. 用Blender打开，导出GLB
7. 放到: `packages/client/public/assets/models/human_warrior.glb`

### 方案B: Kenney（简单）

1. 打开 https://kenney.nl/assets/mini-characters
2. 下载
3. 解压
4. 用Blender处理

---

## 📁 位置说明

- **模型放这里**: `packages/client/public/assets/models/`
- **文件命名**: `human_warrior.glb`, `elf_mage.glb`, 等等
- **程序模型**: 总是可以用！

---

## 💡 我的建议

**先玩游戏！** 看看现在的效果你喜不喜欢。
喜欢 → 继续用，省时间。
不喜欢 → 再换外部模型。
