import { Server, Socket } from 'socket.io';
import { verifyToken, type JWTPayload } from '../middleware/auth.js';

// 存储在线用户
const onlineUsers = new Map<string, { socketId: string; user: JWTPayload }>();
// 存储项目房间
const projectRooms = new Map<string, Set<string>>();

export function websocketHandler(io: Server): void {
  // 认证中间件
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    
    if (!token) {
      return next(new Error('Authentication required'));
    }
    
    const jwt = require('jsonwebtoken');
    const JWT_SECRET = process.env.JWT_SECRET || 'visualforge-secret-key-change-in-production';
    
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
      (socket as any).user = decoded;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = (socket as any).user as JWTPayload;
    console.log(`📡 User connected: ${user.username} (${socket.id})`);
    
    // 添加到在线用户列表
    onlineUsers.set(user.userId, { socketId: socket.id, user });
    
    // 广播用户在线
    io.emit('user:online', { userId: user.userId, username: user.username });
    
    // 加入项目房间
    socket.on('project:join', (projectId: string) => {
      socket.join(`project:${projectId}`);
      
      // 记录项目房间成员
      if (!projectRooms.has(projectId)) {
        projectRooms.set(projectId, new Set());
      }
      projectRooms.get(projectId)!.add(socket.id);
      
      // 通知房间内其他人
      socket.to(`project:${projectId}`).emit('project:user-joined', {
        userId: user.userId,
        username: user.username,
        projectId
      });
      
      console.log(`👤 ${user.username} joined project ${projectId}`);
    });
    
    // 离开项目房间
    socket.on('project:leave', (projectId: string) => {
      socket.leave(`project:${projectId}`);
      
      const room = projectRooms.get(projectId);
      if (room) {
        room.delete(socket.id);
        if (room.size === 0) {
          projectRooms.delete(projectId);
        }
      }
      
      socket.to(`project:${projectId}`).emit('project:user-left', {
        userId: user.userId,
        username: user.username,
        projectId
      });
    });
    
    // 编辑器变更同步
    socket.on('editor:change', (data: {
      projectId: string;
      pageId: string;
      componentId?: string;
      changes: any;
    }) => {
      // 广播给同一项目的其他用户
      socket.to(`project:${data.projectId}`).emit('editor:sync', {
        userId: user.userId,
        username: user.username,
        ...data
      });
    });
    
    // 组件选择同步
    socket.on('editor:select', (data: {
      projectId: string;
      componentIds: string[];
    }) => {
      socket.to(`project:${data.projectId}`).emit('editor:selection-sync', {
        userId: user.userId,
        username: user.username,
        componentIds: data.componentIds
      });
    });
    
    // 实时光标位置
    socket.on('cursor:move', (data: {
      projectId: string;
      position: { x: number; y: number };
    }) => {
      socket.to(`project:${data.projectId}`).emit('cursor:update', {
        userId: user.userId,
        username: user.username,
        position: data.position
      });
    });
    
    // 数据源状态更新
    socket.on('datasource:update', (data: {
      projectId: string;
      dataSourceId: string;
      data: any;
    }) => {
      io.to(`project:${data.projectId}`).emit('datasource:data', {
        dataSourceId: data.dataSourceId,
        data: data.data,
        timestamp: Date.now()
      });
    });
    
    // 断开连接
    socket.on('disconnect', () => {
      console.log(`📴 User disconnected: ${user.username} (${socket.id})`);
      
      onlineUsers.delete(user.userId);
      
      // 从所有项目房间中移除
      projectRooms.forEach((members, projectId) => {
        if (members.has(socket.id)) {
          members.delete(socket.id);
          io.to(`project:${projectId}`).emit('project:user-left', {
            userId: user.userId,
            username: user.username,
            projectId
          });
          
          if (members.size === 0) {
            projectRooms.delete(projectId);
          }
        }
      });
      
      io.emit('user:offline', { userId: user.userId });
    });
  });
  
  // 定时广播在线用户列表
  setInterval(() => {
    const users = Array.from(onlineUsers.values()).map(u => ({
      userId: u.user.userId,
      username: u.user.username,
      role: u.user.role
    }));
    io.emit('users:list', users);
  }, 30000);
  
  console.log('✅ WebSocket handler initialized');
}

// 导出用于在其他地方发送消息
export function emitToProject(io: Server, projectId: string, event: string, data: any): void {
  io.to(`project:${projectId}`).emit(event, data);
}

export function emitToUser(io: Server, userId: string, event: string, data: any): void {
  const user = onlineUsers.get(userId);
  if (user) {
    io.to(user.socketId).emit(event, data);
  }
}
