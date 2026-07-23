#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log('\n🎮 Kenney 模型下载器\n');

const DOWNLOAD_DIR = path.join(__dirname, 'downloads', 'kenney');

// 确保目录存在
if (!fs.existsSync(DOWNLOAD_DIR)) {
  fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
}

console.log('由于网络限制，这个工具暂时演示用法');
console.log('请手动下载Kenney资源，然后用 process-models.js 处理\n');

console.log('📥 如何下载:');
console.log('1. 打开 https://kenney.nl/assets/mini-characters');
console.log('2. 点击 "Download" 按钮');
console.log('3. 选择 "FBX" 格式下载\n');

console.log('下载后:');
console.log(`- 把压缩包解压到: ${DOWNLOAD_DIR}`);
console.log('- 运行: node process-models.js\n');

console.log('🎯 或者你也可以去Mixamo:');
console.log('https://www.mixamo.com\n');
console.log('Mixamo有带骨骼动画的角色，更适合！');

console.log('\n💡 提示:');
console.log('其实现在的程序化模型也已经很好看了！');
console.log('可以先运行游戏看看效果\n');

const readmePath = path.join(DOWNLOAD_DIR, 'README.txt');
const readmeContent = `
Kenney 模型下载说明
====================

请手动下载模型：

1. 访问 https://kenney.nl/assets/mini-characters
2. 点击 Download
3. 选择 FBX 格式

解压后，你可以：
- 用 Blender 打开模型
- 调整大小
- 导出为 GLB 格式
- 放到: packages/client/public/assets/models/

或者：
直接用程序生成的模型，效果也很好！
`;

fs.writeFileSync(readmePath, readmeContent.trim());
console.log(`✓ 创建了说明文件: ${readmePath}\n`);
