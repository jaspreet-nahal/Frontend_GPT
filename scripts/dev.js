const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { parseRedisEnv } = require('../lib/local-env');

const projectRoot = path.resolve(__dirname, '..');
const envFile = path.join(projectRoot, '.env.local');

if (require.main === module) {
  if (fs.existsSync(envFile)) {
    Object.assign(process.env, parseRedisEnv(fs.readFileSync(envFile, 'utf8')));
  }

  const missingKeys = ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']
    .filter(key => !process.env[key] || !process.env[key].trim());
  if (missingKeys.length > 0) {
    console.error(
      `Missing ${missingKeys.join(' and ')}. Add them to .env.local before starting the app.`
    );
    process.exit(1);
  }

  const command = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const server = spawn(command, ['vercel', 'dev', '--yes', '--listen', '3002'], {
    cwd: projectRoot,
    env: process.env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  server.on('error', (error) => {
    console.error(`Could not start Vercel dev server: ${error.message}`);
    process.exitCode = 1;
  });
  server.on('exit', (code) => {
    process.exitCode = code === null ? 1 : code;
  });
}

module.exports = { parseRedisEnv };
