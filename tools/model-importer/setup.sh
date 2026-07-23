#!/bin/bash
# 🎮 一键设置模型导入工具

set -e

echo "
╔═══════════════════════════════════════════╗
║                                           ║
║    🎮 Auto Chess 模型导入工具              ║
║                                           ║
╚═══════════════════════════════════════════╝
"

cd "$(dirname "$0")"

echo "📦 安装依赖..."
if [ -f package.json ]; then
    npm install
else
    echo "⚠️ 没有找到 package.json"
fi

echo ""
echo "✅ 安装完成！"
echo ""
echo "现在可以运行："
echo "  node download-kenney.js   # 下载Kenney免费模型"
echo "  node process-models.js    # 处理模型"
echo "  node generate-config.js   # 生成配置"
echo ""
echo "或者："
echo "  去 https://www.mixamo.com 下载模型"
echo "  然后放到 packages/client/public/assets/models/"
echo ""
