#!/usr/bin/env node
/**
 * Pathway-Deck CLI 入口包装器
 * 使用 tsx 运行 TypeScript 源码，以支持 @/ 路径别名
 */
const { spawn } = require('child_process');
const path = require('path');

const cliEntry = path.resolve(__dirname, '..', 'src', 'cli.ts');

// Windows 上通过 shell 执行 tsx 命令以支持 .cmd 解析
const command = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const args = ['tsx', cliEntry, ...process.argv.slice(2)];

const child = spawn(command, args, {
  stdio: 'inherit',
  cwd: process.cwd(),
  shell: process.platform === 'win32',
});

child.on('exit', (code) => {
  process.exit(code !== null ? code : 0);
});
