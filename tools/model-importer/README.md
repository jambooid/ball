# 🛠️ 模型导入工具集

自动处理模型下载、转换、配置！

---

## 📦 快速开始

### 1. 安装依赖

```bash
cd tools/model-importer
npm install
```

### 2. 下载免费模型

```bash
# 下载Kenney的免费模型
node download-kenney.js

# 或者尝试从Poly.pizza下载
node download-poly-pizza.js
```

### 3. 转换和配置模型

```bash
# 处理已有的模型
node process-models.js

# 生成配置文件
node generate-config.js
```

---

## 🔧 工具说明

### `download-kenney.js`
从Kenney.nl下载免费的角色模型（CC0协议）

**使用方法：**
```bash
node download-kenney.js
```
会下载到 `downloads/kenney/` 文件夹

---

### `download-poly-pizza.js`
从Poly.pizza下载免费低多边形模型

**使用方法：**
```bash
node download-poly-pizza.js [--keyword "knight"]
```

---

### `process-models.js`
自动处理和转换模型

**功能：**
- 缩放模型到合适大小
- 提取模型信息
- 复制到正确位置

**使用方法：**
```bash
node process-models.js --input ./downloads/ --output ../packages/client/public/assets/models/
```

---

### `generate-config.js`
自动生成AssetManager配置

**使用方法：**
```bash
node generate-config.js
```

---

### `blender-import-export.py`
Blender脚本：批量导入导出

**使用方法：**
```bash
blender --background --python blender-import-export.py
```

---

## 🎯 完整工作流示例

```bash
# 1. 进入工具目录
cd tools/model-importer
npm install

# 2. 下载Kenney模型（免费！）
node download-kenney.js

# 3. 处理模型
node process-models.js

# 4. 生成配置
node generate-config.js

# 5. 启动游戏看看效果！
cd ../../
npm run dev
```

---

## 📁 目录结构

```
tools/model-importer/
├── README.md
├── package.json
├── download-kenney.js         # Kenney下载器
├── download-poly-pizza.js    # Poly.pizza下载器
├── process-models.js         # 模型处理器
├── generate-config.js        # 配置生成器
├── blender-import-export.py  # Blender批处理脚本
└── templates/
    └── config-template.js    # 配置模板
```

---

## 🎮 快速测试

不想自己下载？我放了几个测试模型在示例文件夹。

运行：
```bash
node process-models.js --input ./examples/ --output ../packages/client/public/assets/models/
```
