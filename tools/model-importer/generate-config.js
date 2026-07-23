#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import chalk from 'chalk';
import { glob } from 'glob';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const RACES = ['human', 'elf', 'orc', 'undead', 'beast'];
const CLASSES = ['warrior', 'archer', 'mage', 'healer', 'assassin', 'tank'];
const SPECIAL = ['dragon_warrior', 'phoenix_mage'];

function findModelFiles(dir) {
  return glob.sync(`${dir}/*.{glb,gltf}`);
}

function generateConfig(models) {
  const configLines = [];
  configLines.push('// 自动生成的模型配置');
  configLines.push('// 请把这个复制到 AssetManager.ts 中的 modelConfigs');
  configLines.push('');

  for (const race of RACES) {
    for (const cls of CLASSES) {
      const id = `${race}_${cls}`;
      const model = models.find(m => m.id === id);

      configLines.push(`  ${id}: {`);
      if (model) {
        configLines.push(`    modelPath: '/assets/models/${id}.glb',`);
      } else {
        configLines.push(`    modelPath: '', // 没有找到模型`);
      }
      configLines.push(`    scale: 0.8,`);
      configLines.push(`    yOffset: 0,`);
      configLines.push(`    animationClips: {`);
      configLines.push(`      idle: 'Idle',`);
      configLines.push(`      walk: 'Walk',`);
      configLines.push(`      attack: 'Attack',`);
      configLines.push(`      death: 'Death'`);
      configLines.push(`    }`);
      configLines.push(`  },`);
    }
  }

  for (const id of SPECIAL) {
    const model = models.find(m => m.id === id);
    configLines.push(`  ${id}: {`);
    if (model) {
      configLines.push(`    modelPath: '/assets/models/${id}.glb',`);
    } else {
      configLines.push(`    modelPath: '',`);
    }
    configLines.push(`    scale: 0.8,`);
    configLines.push(`    yOffset: 0,`);
    configLines.push(`    animationClips: {`);
    configLines.push(`      idle: 'Idle',`);
    configLines.push(`      walk: 'Walk',`);
    configLines.push(`      attack: 'Attack',`);
    configLines.push(`      death: 'Death'`);
    configLines.push(`    }`);
    configLines.push(`  },`);
  }

  return configLines.join('\n');
}

async function main() {
  console.log(chalk.bold.cyan('\n⚙️ 配置生成器\n'));

  const modelsDir = path.join(__dirname, '../../packages/client/public/assets/models');
  const outputPath = path.join(__dirname, 'model-config.js');

  if (!fs.existsSync(modelsDir)) {
    console.log(chalk.yellow('模型目录不存在，先创建...'));
    fs.mkdirSync(modelsDir, { recursive: true });
  }

  const modelFiles = findModelFiles(modelsDir);

  console.log(chalk.gray(`扫描目录: ${modelsDir}`));

  if (modelFiles.length === 0) {
    console.log(chalk.yellow('没有找到模型文件'));
    console.log(chalk.gray('先运行 node download-kenney.js 或者手动放入GLB文件\n'));
  } else {
    console.log(chalk.green(`✓ 找到 ${modelFiles.length} 个模型文件:\n`));
    modelFiles.forEach(f => {
      console.log(`  - ${path.basename(f)}`);
    });
  }

  const existingModels = modelFiles.map(f => {
    const name = path.basename(f, path.extname(f));
    return { id: name, path: f };
  });

  console.log(chalk.yellow('\n📝 生成配置...'));

  const configContent = generateConfig(existingModels);
  fs.writeFileSync(outputPath, configContent);

  console.log(chalk.green(`✓ 配置已保存到: ${outputPath}\n`));

  console.log(chalk.yellow('📋 下一步:'));
  console.log(chalk.gray('  1. 打开: packages/client/src/board3d/AssetManager.ts'));
  console.log(chalk.gray('  2. 把配置复制到 modelConfigs 对象中'));
  console.log(chalk.gray('  3. 按需调整 scale 和 yOffset 参数\n'));

  console.log(chalk.gray('💡 提示: 没有外部模型也没关系！'));
  console.log(chalk.gray('系统会自动用漂亮的程序化模型代替！\n'));
}

main().catch(console.error);
