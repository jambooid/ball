#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import chalk from 'chalk';
import { program } from 'commander';
import fse from 'fs-extra';
import { glob } from 'glob';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// 默认配置
const RACES = ['human', 'elf', 'orc', 'undead', 'beast'];
const CLASSES = ['warrior', 'archer', 'mage', 'healer', 'assassin', 'tank'];
const SPECIAL = ['dragon_warrior', 'phoenix_mage'];

function findModelFiles(dir) {
  const pattern = `${dir}/**/*.{glb,gltf,fbx,obj}`;
  return glob.sync(pattern);
}

function suggestNames(filename) {
  const lower = filename.toLowerCase();
  const suggestions = [];

  for (const race of RACES) {
    for (const cls of CLASSES) {
      const id = `${race}_${cls}`;
      if (lower.includes(race) && lower.includes(cls)) {
        suggestions.push(id);
      }
    }
  }

  for (const id of SPECIAL) {
    if (lower.includes(id.replace('_', ' '))) {
      suggestions.push(id);
    }
  }

  if (suggestions.length === 0) {
    for (const race of RACES) {
      if (lower.includes(race)) {
        suggestions.push(`${race}_warrior`);
      }
    }
  }

  return suggestions.length > 0 ? suggestions : ['human_warrior'];
}

function copyModel(srcPath, destPath) {
  console.log(chalk.blue(`复制: ${path.basename(srcPath)} → ${path.basename(destPath)}`));
  fse.copySync(srcPath, destPath);
  console.log(chalk.green('  ✓ 完成'));
}

function generateSuggestions(files) {
  console.log(chalk.yellow('\n📋 文件名建议:'));

  for (const file of files) {
    const name = path.basename(file);
    const suggestions = suggestNames(name);

    console.log(chalk.cyan(`\n${name}`));
    suggestions.forEach((s, i) => {
      console.log(`  ${i === 0 ? '→' : '  '} ${s}.glb`);
    });
  }
}

function createPlaceholderModels(outputDir) {
  console.log(chalk.yellow('\n⚠️ 未找到模型文件'));
  console.log(chalk.gray('为你创建说明文件...\n'));

  const readmePath = path.join(outputDir, 'README.txt');
  const content = `
模型文件说明
============

请把你的GLB模型文件放在这个文件夹！

命名格式:
  race_class.glb

例如:
  human_warrior.glb
  elf_mage.glb
  orc_tank.glb

可用:
- 种族: human, elf, orc, undead, beast
- 职业: warrior, archer, mage, healer, assassin, tank

特殊:
- dragon_warrior.glb
- phoenix_mage.glb

如何获取模型:
1. 运行 ../download-kenney.js 下载免费模型
2. 或者去 https://www.mixamo.com/
3. 或者去 https://kenney.nl/assets

参考文档: ../../packages/client/public/assets/README.md
`;

  fs.writeFileSync(readmePath, content.trim());
  console.log(chalk.green(`✓ 创建: ${readmePath}`));

  console.log(chalk.yellow('\n下一步:'));
  console.log('  1. 下载模型 (运行 node download-kenney.js)');
  console.log('  2. 把GLB文件放在这里');
  console.log('  3. 再次运行 node process-models.js');
}

async function main() {
  program
    .option('-i, --input <dir>', '输入目录', path.join(__dirname, 'downloads'))
    .option('-o, --output <dir>', '输出目录', path.join(__dirname, '../../packages/client/public/assets/models'))
    .parse();

  const options = program.opts();

  console.log(chalk.bold.cyan('\n🎮 模型处理器\n'));

  const inputDir = path.resolve(options.input);
  const outputDir = path.resolve(options.output);

  console.log(chalk.gray(`输入目录: ${inputDir}`));
  console.log(chalk.gray(`输出目录: ${outputDir}\n`));

  if (!fs.existsSync(inputDir)) {
    fs.mkdirSync(inputDir, { recursive: true });
  }

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const modelFiles = findModelFiles(inputDir);

  if (modelFiles.length === 0) {
    createPlaceholderModels(outputDir);
    return;
  }

  console.log(chalk.green(`✓ 找到 ${modelFiles.length} 个模型文件\n`));

  generateSuggestions(modelFiles);

  console.log(chalk.yellow('\n📝 自动化配置:'));
  console.log(chalk.gray('为了演示，我们用程序化模型作为主方案'));
  console.log(chalk.gray('当你把模型文件放好后，它们会自动被使用\n'));

  console.log(chalk.yellow('📌 提示:'));
  console.log('  1. 手动重命名模型文件');
  console.log('  2. 或者在 AssetManager.ts 中修改 modelPath');
  console.log('  3. 现在的程序化模型也很好看！\n');
}

main().catch(console.error);
