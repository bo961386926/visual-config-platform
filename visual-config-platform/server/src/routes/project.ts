import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import { authenticate, requirePermission, logOperation, type AuthRequest } from '../middleware/auth.js';

const router = Router();

// 获取项目列表
router.get('/', authenticate, (req: AuthRequest, res: Response) => {
  try {
    const { tenantId, status, page = 1, limit = 20 } = req.query;
    
    let query = 'SELECT * FROM projects WHERE 1=1';
    const params: any[] = [];
    
    // 非管理员只能查看自己创建的项目
    if (req.user!.role !== 'admin') {
      query += ' AND tenant_id = ?';
      params.push(req.user!.tenantId);
    } else if (tenantId) {
      query += ' AND tenant_id = ?';
      params.push(tenantId);
    }
    
    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }
    
    query += ' ORDER BY updated_at DESC';
    
    // 分页
    const offset = (Number(page) - 1) * Number(limit);
    query += ' LIMIT ? OFFSET ?';
    params.push(Number(limit), offset);
    
    const projects = db.prepare(query).all(...params);
    
    // 获取总数
    let countQuery = 'SELECT COUNT(*) as total FROM projects WHERE 1=1';
    const countParams: any[] = [];
    
    if (req.user!.role !== 'admin') {
      countQuery += ' AND tenant_id = ?';
      countParams.push(req.user!.tenantId);
    } else if (tenantId) {
      countQuery += ' AND tenant_id = ?';
      countParams.push(tenantId);
    }
    
    if (status) {
      countQuery += ' AND status = ?';
      countParams.push(status);
    }
    
    const { total } = db.prepare(countQuery).get(...countParams) as any;
    
    res.json({
      data: projects,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Get projects error:', error);
    res.status(500).json({ error: 'Failed to get projects' });
  }
});

// 创建项目
router.post('/', authenticate, requirePermission('project:write'), (req: AuthRequest, res: Response) => {
  try {
    const { name, type, description, canvasWidth, canvasHeight } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Project name is required' });
    }
    
    const projectId = uuidv4();
    const width = canvasWidth || 1920;
    const height = canvasHeight || 1080;
    
    // 创建项目
    db.prepare(`
      INSERT INTO projects (id, name, type, description, canvas_width, canvas_height, tenant_id, created_by, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      projectId,
      name,
      type || 'dashboard',
      description || null,
      width,
      height,
      req.user!.tenantId,
      req.user!.userId,
      'draft'
    );
    
    // 创建默认首页
    const pageId = uuidv4();
    db.prepare(`
      INSERT INTO pages (id, project_id, name, slug, canvas_config, is_home)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      pageId,
      projectId,
      '首页',
      'home',
      JSON.stringify({
        width,
        height,
        background: '#1a1a2e',
        grid: true,
        gridSize: 20
      }),
      1
    );
    
    logOperation(req.user!.userId, req.user!.tenantId, 'project.create', 'project', projectId, { name, type });
    
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    res.status(201).json(project);
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ error: 'Failed to create project' });
  }
});

// 获取项目详情
router.get('/:id', authenticate, requirePermission('project:read'), (req: AuthRequest, res: Response) => {
  try {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id) as any;
    
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // 检查权限
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    // 获取项目页面
    const pages = db.prepare('SELECT * FROM pages WHERE project_id = ? ORDER BY is_home DESC, created_at').all(project.id);
    
    // 获取每个页面的组件
    const pagesWithComponents = pages.map((page: any) => {
      const components = db.prepare('SELECT * FROM components WHERE page_id = ? ORDER BY z_index').all(page.id);
      return {
        ...page,
        components: components.map((c: any) => ({
          ...c,
          transform: JSON.parse(c.transform),
          props: JSON.parse(c.props),
          style: JSON.parse(c.style),
          animations: JSON.parse(c.animations),
          events: JSON.parse(c.events),
          data_binding: JSON.parse(c.data_binding)
        }))
      };
    });
    
    res.json({
      ...project,
      pages: pagesWithComponents
    });
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ error: 'Failed to get project' });
  }
});

// 更新项目
router.put('/:id', authenticate, requirePermission('project:write'), (req: AuthRequest, res: Response) => {
  try {
    const { name, type, description, canvasWidth, canvasHeight, status, thumbnail } = req.body;
    const projectId = req.params.id;
    
    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;
    if (!existing) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // 检查权限
    if (req.user!.role !== 'admin' && existing.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    db.prepare(`
      UPDATE projects SET 
        name = COALESCE(?, name),
        type = COALESCE(?, type),
        description = COALESCE(?, description),
        canvas_width = COALESCE(?, canvas_width),
        canvas_height = COALESCE(?, canvas_height),
        thumbnail = COALESCE(?, thumbnail),
        status = COALESCE(?, status),
        updated_at = datetime('now')
      WHERE id = ?
    `).run(name, type, description, canvasWidth, canvasHeight, thumbnail, status, projectId);
    
    logOperation(req.user!.userId, req.user!.tenantId, 'project.update', 'project', projectId, { name, status });
    
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    res.json(project);
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ error: 'Failed to update project' });
  }
});

// 删除项目
router.delete('/:id', authenticate, requirePermission('project:delete'), (req: AuthRequest, res: Response) => {
  try {
    const projectId = req.params.id;
    
    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    if (!existing) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // 检查权限
    if (req.user!.role !== 'admin') {
      const project = existing as any;
      if (project.tenant_id !== req.user!.tenantId) {
        return res.status(403).json({ error: 'Permission denied' });
      }
    }
    
    db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
    
    logOperation(req.user!.userId, req.user!.tenantId, 'project.delete', 'project', projectId);
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

// 复制项目
router.post('/:id/duplicate', authenticate, requirePermission('project:write'), (req: AuthRequest, res: Response) => {
  try {
    const originalId = req.params.id;
    const { name } = req.body;
    
    const original = db.prepare('SELECT * FROM projects WHERE id = ?').get(originalId) as any;
    if (!original) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // 检查权限
    if (req.user!.role !== 'admin' && original.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const newProjectId = uuidv4();
    
    // 复制项目
    db.prepare(`
      INSERT INTO projects (id, name, type, description, canvas_width, canvas_height, tenant_id, created_by, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newProjectId,
      name || `${original.name} (副本)`,
      original.type,
      original.description,
      original.canvas_width,
      original.canvas_height,
      req.user!.tenantId,
      req.user!.userId,
      'draft'
    );
    
    // 复制页面和组件
    const pages = db.prepare('SELECT * FROM pages WHERE project_id = ?').all(originalId);
    
    for (const page of pages as any[]) {
      const newPageId = uuidv4();
      
      db.prepare(`
        INSERT INTO pages (id, project_id, name, slug, canvas_config, is_home)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        newPageId,
        newProjectId,
        page.name,
        page.slug,
        page.canvas_config,
        page.is_home
      );
      
      // 复制组件
      const components = db.prepare('SELECT * FROM components WHERE page_id = ?').all(page.id);
      
      for (const comp of components as any[]) {
        db.prepare(`
          INSERT INTO components (id, page_id, parent_id, name, type, category, transform, props, style, animations, events, data_binding, locked, visible, z_index)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          uuidv4(),
          newPageId,
          null, // parent_id 需要重新映射
          comp.name,
          comp.type,
          comp.category,
          comp.transform,
          comp.props,
          comp.style,
          comp.animations,
          comp.events,
          comp.data_binding,
          comp.locked,
          comp.visible,
          comp.z_index
        );
      }
    }
    
    logOperation(req.user!.userId, req.user!.tenantId, 'project.duplicate', 'project', newProjectId, { originalId });
    
    const newProject = db.prepare('SELECT * FROM projects WHERE id = ?').get(newProjectId);
    res.status(201).json(newProject);
  } catch (error) {
    console.error('Duplicate project error:', error);
    res.status(500).json({ error: 'Failed to duplicate project' });
  }
});

// 导出项目
router.get('/:id/export', authenticate, requirePermission('project:read'), (req: AuthRequest, res: Response) => {
  try {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id) as any;
    
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // 获取所有页面和组件
    const pages = db.prepare('SELECT * FROM pages WHERE project_id = ?').all(project.id);
    
    const exportData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      project: {
        name: project.name,
        type: project.type,
        description: project.description,
        canvasWidth: project.canvas_width,
        canvasHeight: project.canvas_height
      },
      pages: pages.map((page: any) => {
        const components = db.prepare('SELECT * FROM components WHERE page_id = ? ORDER BY z_index').all(page.id);
        return {
          name: page.name,
          slug: page.slug,
          canvasConfig: JSON.parse(page.canvas_config),
          components: components.map((c: any) => ({
            name: c.name,
            type: c.type,
            category: c.category,
transform: JSON.parse(c.transform),
            props: JSON.parse(c.props),
            style: JSON.parse(c.style),
            animations: JSON.parse(c.animations),
            events: JSON.parse(c.events)
          }))
        };
      })
    };
    
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${project.name}.json"`);
    res.json(exportData);
  } catch (error) {
    console.error('Export project error:', error);
    res.status(500).json({ error: 'Failed to export project' });
  }
});

export { router as projectRouter };
