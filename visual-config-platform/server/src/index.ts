import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';

import { projectRouter } from './routes/project.js';
import { pageRouter } from './routes/page.js';
import { componentRouter } from './routes/component.js';
import { dataSourceRouter } from './routes/dataSource.js';
import { authRouter } from './routes/auth.js';
import { publishRouter } from './routes/publish.js';
import { templateRouter } from './routes/template.js';
import { websocketHandler } from './services/websocket.js';
import { dataCollector } from './services/dataCollector.js';
import { initDefaultTenant } from './middleware/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// 创建 Express 应用
const app = express();
const httpServer = createServer(app);

// Socket.IO 配置
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true
  },
  pingTimeout: 60000,
  pingInterval: 25000
});

// 中间件
app.use(helmet({ 
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(morgan('combined'));

// 静态文件 - 用于已发布项目
app.use('/projects', express.static(path.join(__dirname, '../../public/projects')));

// API 路由
app.use('/api/auth', authRouter);
app.use('/api/projects', projectRouter);
app.use('/api/pages', pageRouter);
app.use('/api/components', componentRouter);
app.use('/api/data-sources', dataSourceRouter);
app.use('/api/publish', publishRouter);
app.use('/api/templates', templateRouter);

// 健康检查
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage()
  });
});

// API 状态
app.get('/api/status', (req, res) => {
  res.json({
    version: '1.0.0',
    dataSources: dataCollector.getConnectedSources(),
    timestamp: new Date().toISOString()
  });
});

// 404 处理
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// 错误处理
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);
  
  // 开发环境返回详细错误
  if (process.env.NODE_ENV === 'development') {
    res.status(500).json({ 
      error: 'Internal server error',
      message: err.message,
      stack: err.stack
    });
  } else {
    res.status(500).json({ error: 'Internal server error' });
  }
});

const PORT = process.env.PORT || 3001;

// 启动服务器
httpServer.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🚀 VisualForge API Server                               ║
║                                                           ║
║   API:    http://localhost:${PORT}                          ║
║   Socket: ws://localhost:${PORT}                             ║
║                                                           ║
║   Default Login:                                          ║
║   Username: admin                                         ║
║   Password: admin123                                      ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
  `);
  
  // 初始化默认租户和用户
  initDefaultTenant();
  
  // 启动数据采集器
  dataCollector.start();
});

// WebSocket 处理
websocketHandler(io);

// 优雅关闭
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  dataCollector.stop();
  httpServer.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  dataCollector.stop();
  httpServer.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

export { app, io };
