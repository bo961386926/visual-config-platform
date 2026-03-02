import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import { 
  generateToken, 
  verifyPassword, 
  authenticate, 
  requireRole,
  rolePermissions,
  logOperation,
  type AuthRequest 
} from '../middleware/auth.js';

const router = Router();

// 用户登录
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as any;
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    if (user.status !== 'active') {
      return res.status(401).json({ error: 'Account is disabled' });
    }
    
    const isValid = await verifyPassword(password, user.password_hash);
    
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const token = generateToken({
      userId: user.id,
      tenantId: user.tenant_id,
      username: user.username,
      role: user.role,
      permissions: JSON.parse(user.permissions || '[]')
    });
    
    // 记录登录日志
    logOperation(user.id, user.tenant_id, 'user.login', 'user', user.id);
    
    const { password_hash, ...safeUser } = user;
    
    res.json({
      token,
      user: safeUser
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// 用户注册
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { username, password, email, phone, tenantId } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    
    // 检查用户名是否存在
    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) {
      return res.status(409).json({ error: 'Username already exists' });
    }
    
    const bcrypt = await import('bcrypt');
    const passwordHash = await bcrypt.hash(password, 10);
    
    const userId = uuidv4();
    const finalTenantId = tenantId || 'default';
    
    db.prepare(`
      INSERT INTO users (id, tenant_id, username, password_hash, email, phone, role, status, permissions)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      finalTenantId,
      username,
      passwordHash,
      email || null,
      phone || null,
      'viewer',
      'active',
      JSON.stringify(rolePermissions.viewer)
    );
    
    const token = generateToken({
      userId,
      tenantId: finalTenantId,
      username,
      role: 'viewer',
      permissions: rolePermissions.viewer
    });
    
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const { password_hash, ...safeUser } = user as any;
    
    logOperation(userId, finalTenantId, 'user.register', 'user', userId);
    
    res.status(201).json({ token, user: safeUser });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// 获取当前用户信息
router.get('/me', authenticate, (req: AuthRequest, res: Response) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.userId) as any;
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const { password_hash, ...safeUser } = user;
    res.json(safeUser);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to get user info' });
  }
});

// 修改密码
router.put('/password', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const userId = req.user!.userId;
    
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ error: 'Old and new password are required' });
    }
    
    const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as any;
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const isValid = await verifyPassword(oldPassword, user.password_hash);
    
    if (!isValid) {
      return res.status(401).json({ error: 'Old password is incorrect' });
    }
    
    const bcrypt = await import('bcrypt');
    const newHash = await bcrypt.hash(newPassword, 10);
    
    db.prepare('UPDATE users SET password_hash = ?, updated_at = datetime("now") WHERE id = ?')
      .run(newHash, userId);
    
    logOperation(userId, req.user!.tenantId, 'user.changePassword', 'user', userId);
    
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Failed to change password' });
  }
});

// ===== 租户管理 (仅管理员) =====

// 获取租户列表
router.get('/tenants', authenticate, requireRole('admin'), (req: AuthRequest, res: Response) => {
  try {
    const tenants = db.prepare('SELECT * FROM tenants ORDER BY created_at DESC').all();
    res.json(tenants);
  } catch (error) {
    console.error('Get tenants error:', error);
    res.status(500).json({ error: 'Failed to get tenants' });
  }
});

// 创建租户
router.post('/tenants', authenticate, requireRole('admin'), (req: AuthRequest, res: Response) => {
  try {
    const { name, code, config } = req.body;
    
    if (!name || !code) {
      return res.status(400).json({ error: 'Name and code are required' });
    }
    
    // 检查 code 是否存在
    const existing = db.prepare('SELECT id FROM tenants WHERE code = ?').get(code);
    if (existing) {
      return res.status(409).json({ error: 'Tenant code already exists' });
    }
    
    const id = uuidv4();
    db.prepare(`
      INSERT INTO tenants (id, name, code, status, config)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, name, code, 'active', JSON.stringify(config || {}));
    
    logOperation(req.user!.userId, req.user!.tenantId, 'tenant.create', 'tenant', id, { name, code });
    
    const tenant = db.prepare('SELECT * FROM tenants WHERE id = ?').get(id);
    res.status(201).json(tenant);
  } catch (error) {
    console.error('Create tenant error:', error);
    res.status(500).json({ error: 'Failed to create tenant' });
  }
});

// 获取租户详情
router.get('/tenants/:id', authenticate, requireRole('admin'), (req: AuthRequest, res: Response) => {
  try {
    const tenant = db.prepare('SELECT * FROM tenants WHERE id = ?').get(req.params.id);
    
    if (!tenant) {
      return res.status(404).json({ error: 'Tenant not found' });
    }
    
    res.json(tenant);
  } catch (error) {
    console.error('Get tenant error:', error);
    res.status(500).json({ error: 'Failed to get tenant' });
  }
});

// 更新租户
router.put('/tenants/:id', authenticate, requireRole('admin'), (req: AuthRequest, res: Response) => {
  try {
    const { name, status, config } = req.body;
    const tenantId = req.params.id;
    
    const existing = db.prepare('SELECT * FROM tenants WHERE id = ?').get(tenantId);
    if (!existing) {
      return res.status(404).json({ error: 'Tenant not found' });
    }
    
    db.prepare(`
      UPDATE tenants SET name = ?, status = ?, config = ?, updated_at = datetime("now")
      WHERE id = ?
    `).run(name, status, JSON.stringify(config || {}), tenantId);
    
    logOperation(req.user!.userId, req.user!.tenantId, 'tenant.update', 'tenant', tenantId, { name, status });
    
    const tenant = db.prepare('SELECT * FROM tenants WHERE id = ?').get(tenantId);
    res.json(tenant);
  } catch (error) {
    console.error('Update tenant error:', error);
    res.status(500).json({ error: 'Failed to update tenant' });
  }
});

// ===== 用户管理 =====

// 获取用户列表
router.get('/users', authenticate, (req: AuthRequest, res: Response) => {
  try {
    const { tenantId, role, status } = req.query;
    
    let query = 'SELECT id, tenant_id, username, email, phone, role, status, permissions, created_at, updated_at FROM users WHERE 1=1';
    const params: any[] = [];
    
    // 非管理员只能查看同租户用户
    if (req.user!.role !== 'admin') {
      query += ' AND tenant_id = ?';
      params.push(req.user!.tenantId);
    } else if (tenantId) {
      query += ' AND tenant_id = ?';
      params.push(tenantId);
    }
    
    if (role) {
      query += ' AND role = ?';
      params.push(role);
    }
    
    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }
    
    query += ' ORDER BY created_at DESC';
    
    const users = db.prepare(query).all(...params);
    res.json(users);
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Failed to get users' });
  }
});

// 创建用户
router.post('/users', authenticate, requireRole('admin', 'editor'), async (req: AuthRequest, res: Response) => {
  try {
    const { username, password, email, phone, role, tenantId } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    
    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) {
      return res.status(409).json({ error: 'Username already exists' });
    }
    
    const bcrypt = await import('bcrypt');
    const passwordHash = await bcrypt.hash(password, 10);
    
    const id = uuidv4();
    const finalTenantId = tenantId || req.user!.tenantId;
    const finalRole = role || 'viewer';
    
    db.prepare(`
      INSERT INTO users (id, tenant_id, username, password_hash, email, phone, role, status, permissions)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      finalTenantId,
      username,
      passwordHash,
      email || null,
      phone || null,
      finalRole,
      'active',
      JSON.stringify(rolePermissions[finalRole] || [])
    );
    
    logOperation(req.user!.userId, req.user!.tenantId, 'user.create', 'user', id, { username, role: finalRole });
    
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    const { password_hash, ...safeUser } = user as any;
    
    res.status(201).json(safeUser);
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// 获取用户详情
router.get('/users/:id', authenticate, (req: AuthRequest, res: Response) => {
  try {
    const user = db.prepare(`
      SELECT id, tenant_id, username, email, phone, role, status, permissions, created_at, updated_at 
      FROM users WHERE id = ?
    `).get(req.params.id) as any;
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // 非管理员只能查看同租户用户
    if (req.user!.role !== 'admin' && user.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    res.json(user);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

// 更新用户
router.put('/users/:id', authenticate, (req: AuthRequest, res: Response) => {
  try {
    const { email, phone, role, status } = req.body;
    const userId = req.params.id;
    
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
    if (!existing) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // 非管理员只能更新自己
    if (req.user!.role !== 'admin' && userId !== req.user!.userId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    // 非管理员不能修改角色
    let finalRole = existing.role;
    if (req.user!.role === 'admin' && role) {
      finalRole = role;
    }
    
    const permissions = role ? JSON.stringify(rolePermissions[role]) : existing.permissions;
    
    db.prepare(`
      UPDATE users SET email = ?, phone = ?, role = ?, status = ?, permissions = ?, updated_at = datetime("now")
      WHERE id = ?
    `).run(email, phone, finalRole, status, permissions, userId);
    
    logOperation(req.user!.userId, req.user!.tenantId, 'user.update', 'user', userId, { role, status });
    
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const { password_hash, ...safeUser } = user as any;
    
    res.json(safeUser);
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// 删除用户
router.delete('/users/:id', authenticate, requireRole('admin'), (req: AuthRequest, res: Response) => {
  try {
    const userId = req.params.id;
    
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!existing) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // 不能删除自己
    if (userId === req.user!.userId) {
      return res.status(400).json({ error: 'Cannot delete yourself' });
    }
    
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    
    logOperation(req.user!.userId, req.user!.tenantId, 'user.delete', 'user', userId);
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

export { router as authRouter };

// 初始化/修复管理员账号
router.post('/setup', async (req: Request, res: Response) => {
  try {
    const bcrypt = await import('bcrypt');
    
    // 检查是否已有 admin 用户
    let adminUser = db.prepare('SELECT * FROM users WHERE username = ?').get('admin') as any;
    
    const passwordHash = await bcrypt.default.hash('admin123', 10);
    
    if (adminUser) {

// 初始化管理员账号
router.post('/init', async (req: Request, res: Response) => {
  try {
    const bcrypt = await import('bcrypt');
    const { v4: uuidv4 } = await import('uuid');
    
    // 检查是否已有 admin
    const existing = db.prepare('SELECT * FROM users WHERE username = ?').get('admin');
    
    if (existing) {
      // 更新为 active
      db.prepare('UPDATE users SET status = ? WHERE username = ?').run('active', 'admin');
    } else {
      const hash = await bcrypt.default.hash('admin123', 10);
      db.prepare(`INSERT INTO users (id, tenant_id, username, password_hash, email, role, status, permissions) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(uuidv4(), 'default', 'admin', hash, 'admin@local', 'admin', 'active', JSON.stringify(rolePermissions.admin));
    }
    
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});
