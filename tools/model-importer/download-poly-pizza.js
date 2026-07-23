#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import fetch from 'node-fetch';
import chalk from 'chalk';
import { program } from 'commander';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOWNLOAD_DIR = path.join(__dirname, 'downloads', 'poly-pizza');

// Poly.pizza API (非官方)
const SEARCH_URL = 'https://poly.pizza/api/models';

const SAMPLE_MODELS = [
  {
    name: 'Low Poly Knight',
    keyword: 'knight',
    url: ''
  },
  {
    name: 'Low Poly Mage',
    keyword: 'mage',
    url: ''
  },
  {
    name: 'Low Poly Archer',
    keyword: 'archer',
    url: ''
  }
];

async function searchModels(keyword) {
  console.log(chalk.blue(`\n搜索关键词: ${keyword}`));

  try {
    const response = await fetch(`https://poly.pizza/api/models/search?q=${encodeURIComponent(keyword)}`);
    if (!response.ok) {
      throw new Error('搜索失败');
    }
    const data = await response.json();
    return data.results || [];
  } catch (error) {
    console.log(chalk.yellow('Poly.pizza API暂时不可用，使用备选方案'));
    return [];
  }
}

async function downloadModelDirect(url, filename) {
  console.log(chalk.blue(`正在下载: ${filename}`));
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('下载失败');
  }
  const buffer = await response.buffer();
  const destPath = path.join(DOWNLOAD_DIR, filename);
  fs.writeFileSync(destPath, buffer);
  console.log(chalk.green(`✓ 已保存: ${destPath}`));
}

function showAlternativeSources() {
  console.log(chalk.yellow('\n📚 备选资源:'));

  console.log(chalk.cyan('\n1. Mixamo (最推荐)'));
  console.log('   网址: https://www.mixamo.com');
  console.log('   优点: 1000+角色, 2000+动画, 完全免费');
  console.log('   缺点: 需要Adobe账号');

  console.log(chalk.cyan('\n2. Kenney.nl (备选)'));
  console.log('   网址: https://kenney.nl/assets');
  console.log('   优点: CC0协议, 简约风格, 商业友好');
  console.log('   提示: 运行 node download-kenney.js');

  console.log(chalk.cyan('\n3. Sketchfab (搜索免费)'));
  console.log('   网址: https://sketchfab.com/');
  console.log('   搜索: "low poly character free download"');
  console.log('   筛选: Free & Downloadable');

  console.log(chalk.cyan('\n4. itch.io'));
  console.log('   网址: https://itch.io/game-assets/free/tag-3d');
  console.log('   有很多$1-$5的优质资源包');
}

async function main() {
  program
    .option('-k, --keyword <word>', '搜索关键词', 'knight')
    .parse();

  const options = program.opts();

  console.log(chalk.bold.cyan('\n🍕 Poly.pizza 模型下载器 (备选方案)\n'));

  console.log(chalk.yellow('⚠️ 注意:'));
  console.log(chalk.gray('Poly.pizza没有公开API，建议使用其他资源\n'));

  showAlternativeSources();

  console.log(chalk.yellow('\n🎯 快速开始建议:'));
  console.log('  1. 先运行: node download-kenney.js');
  console.log('  2. 去Mixamo挑几个喜欢的角色');
  console.log('  3. 用Blender转换格式');
  console.log('  4. 运行: node process-models.js\n');

  console.log(chalk.gray('Poly.pizza的下载功能暂时禁用，因为没有官方API'));
  console.log(chalk.gray('如果需要，可以手动下载后用process-models.js处理\n'));
}

main().catch(console.error);
