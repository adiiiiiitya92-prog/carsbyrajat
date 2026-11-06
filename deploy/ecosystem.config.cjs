// PM2 process file.  Start:  pm2 start deploy/ecosystem.config.cjs && pm2 save
// Keep ONE instance (fork mode): login/enquiry rate limits are kept in memory.
module.exports = {
  apps: [
    {
      name: "carsbyrajat",
      cwd: __dirname + "/..",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000 -H 127.0.0.1",
      exec_mode: "fork",
      instances: 1,
      env: { NODE_ENV: "production" },
      max_memory_restart: "700M",
      kill_timeout: 10000,
      time: true,
    },
  ],
};
