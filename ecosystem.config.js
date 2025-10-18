module.exports = {
  apps: [
    {
      name: 'pharmabot-frontend',
      cwd: './frontend',
      script: './start.sh',
      interpreter: 'bash',
      env: {
        NODE_ENV: 'production',
        PORT: 3500
      },
      instances: 1,
      exec_mode: 'fork',
      autorestart: false,
      watch: false,
      max_memory_restart: '1G'
    },
    {
      name: 'pharmabot-backend',
      cwd: './backend',
      script: './start.sh',
      interpreter: 'bash',
      env: {
        PYTHONPATH: '.',
        PORT: 3510
      },
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '512M'
    }
  ]
};
