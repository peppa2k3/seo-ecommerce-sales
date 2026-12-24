// PM2 for a VPS without Docker:  pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup
module.exports = { apps: [
  { name: 'shop-api', cwd: './backend', script: 'src/server.js', instances: 1, env: { NODE_ENV: 'production' }, max_memory_restart: '600M', time: true },
  { name: 'shop-web', cwd: './frontend', script: 'node_modules/next/dist/bin/next', args: 'start -p 3000', env: { NODE_ENV: 'production' }, max_memory_restart: '700M', time: true },
] };
