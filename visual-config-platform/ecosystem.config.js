{
  "name": "visualforge",
  "version": "1.0.0",
  "description": "VisualForge - Visual Configuration Platform",
  "apps": [
    {
      "name": "visualforge-server",
      "script": "dist/index.js",
      "cwd": "./server",
      "instances": 1,
      "exec_mode": "cluster",
      "watch": false,
      "ignore_watch": ["node_modules", "data", "public"],
      "env": {
        "NODE_ENV": "development",
        "PORT": 3001,
        "JWT_SECRET": "visualforge-secret-key-change-in-production"
      },
      "env_production": {
        "NODE_ENV": "production",
        "PORT": 3001,
        "JWT_SECRET": "visualforge-secret-key-change-in-production"
      },
      "error_file": "logs/visualforge-error.log",
      "out_file": "logs/visualforge-out.log",
      "log_date_format": "YYYY-MM-DD HH:mm:ss Z",
      "merge_logs": true,
      "max_memory_restart": "500M",
      "autorestart": true,
      "max_restarts": 10,
      "min_uptime": "10s",
      "restart_delay": 1000,
      "kill_timeout": 5000,
      "listen_timeout": 8000,
      "wait_ready": true
    }
  ]
}
