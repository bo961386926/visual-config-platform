import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';

const JWT_SECRET = process.env.JWT_SECRET || 'visualforge-secret-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export interface JWTPayload {
  userId: string;
  tenantId: string;
  username: string;
  role: string;
  permissions: string[];
}

export interface AuthRequest extends Request {
  user?: JWTPayload;
}

// 角色权限配置
export const rolePermissions: Record<string, string[]> = {
  admin: ['*'],
  editor: [
    'project:read', 'project:write', 'project:delete',
    'page:read', 'page:write', 'page:delete', 'page:publish',
    'component:read', 'component:write', 'component:delete',
    'data_source:read', 'data_source:write', 'data_source:delete',
    'template:read', 'template:write', 'template:delete'
  ],
  viewer: [
    'project:read',
    'page:read',
    'component:read',
    'template:read'
  ]
};

// 生成 JWT Token
export function generateToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

// 验证 JWT Token
export function verifyToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload;
  } catch {
    return null;
  }
}

// 密码哈希
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

// 密码验证
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// JWT 认证中间件
export function authenticate(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'No token provided' });
    return;
  }
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }
  
  req.user = payload;
  next();
}

// 权限检查中间件
export function requirePermission(permission: string) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const userPermissions = req.user?.permissions || [];
    
    // admin 拥有所有权限
    if (userPermissions.includes('*')) {
      return next();
    }
    
    if (!userPermissions.includes(permission)) {
      res.status(403).json({ error: 'Permission denied', required: permission });
      return;
    }
    
    next();
  };
}

// 角色检查中间件
export function requireRole(...roles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient role', required: roles });
      return;
    }
    
    next();
  };
}

// 初始化默认租户和用户
export function initDefaultTenant(): void {
  const defaultTenant = db.prepare('SELECT * FROM tenants WHERE code = ?').get('default');
  
  if (!defaultTenant) {
    db.prepare(`
      INSERT INTO tenants (id, name, code, status, config)
      VALUES (?, ?, ?, ?, ?)
    `).run(uuidv4(), 'Default Tenant', 'default', 'active', '{}');
    console.log('✅ Default tenant created');
  }
  
  // 创建默认管理员用户 (密码: admin123)
  const adminUser = db.prepare('SELECT * FROM users WHERE username = ?').get('admin');
  
  if (!adminUser) {
    const passwordHash = bcrypt.hashSync('admin123', 10);
    db.prepare(`
      INSERT INTO users (id, tenant_id, username, password_hash, email, role, status, permissions)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(), 
      'default', 
      'admin', 
      passwordHash, 
      'admin@visualforge.local',
      'admin', 
      'active',
      JSON.stringify(rolePermissions.admin)
    );
    console.log('✅ Default admin user created (admin / admin123)');
  }
}

// 记录操作日志
export function logOperation(
  userId: string | undefined,
  tenantId: string,
  action: string,
  resourceType: string,
  resourceId?: string,
  details?: Record<string, any>
): void {
  try {
    db.prepare(`
      INSERT INTO operation_logs (id, tenant_id, user_id, action, resource_type, resource_id, details)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(),
      tenantId,
      userId || 'system',
      action,
      resourceType,
      resourceId || null,
      JSON.stringify(details || {})
    );
  } catch (error) {
    console.error('Failed to log operation:', error);
  }
}

export { db };
