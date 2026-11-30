module.exports = {
  apps: [
    {
      name: 'bintangcasn-backend',
      cwd: '/var/www/bintangcasn.com/backend',
      script: 'src/server.js',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        PORT: 5001,
      },
      max_memory_restart: '512M',
      error_file: '/var/log/pm2/bintangcasn-error.log',
      out_file: '/var/log/pm2/bintangcasn-out.log',
    },
  ],
};
