import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import { authenticate, requirePermission, logOperation, type AuthRequest } from '../middleware/auth.js';

const router = Router();

// 获取页面列表
router.get('/', authenticate, (req: AuthRequest, res: Response) => {
  try {
    const { projectId } = req.query;
    
    if (!projectId) {
      return res.status(400).json({ error: 'Project ID is required' });
    }
    
    // 验证项目权限
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const pages = db.prepare('SELECT * FROM pages WHERE project_id = ? ORDER BY is_home DESC, created_at').all(projectId);
    res.json(pages);
  } catch (error) {
    console.error('Get pages error:', error);
    res.status(500).json({ error: 'Failed to get pages' });
  }
});

// 创建页面
router.post('/', authenticate, requirePermission('project:write'), (req: AuthRequest, res: Response) => {
  try {
    const { projectId, name, slug, canvasConfig } = req.body;
    
    if (!projectId || !name) {
      return res.status(400).json({ error: 'Project ID and name are required' });
    }
    
    // 验证项目权限
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const pageId = uuidv4();
    const finalSlug = slug || name.toLowerCase().replace(/\s+/g, '-');
    
    db.prepare(`
      INSERT INTO pages (id, project_id, name, slug, canvas_config, is_home)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      pageId,
      projectId,
      name,
      finalSlug,
      JSON.stringify(canvasConfig || {
        width: project.canvas_width,
        height: project.canvas_height,
        background: '#1a1a2e',
        grid: true,
        gridSize: 20
      }),
      0
    );
    
    logOperation(req.user!.userId, req.user!.tenantId, 'page.create', 'page', pageId, { projectId, name });
    
    const page = db.prepare('SELECT * FROM pages WHERE id = ?').get(pageId);
    res.status(201).json(page);
  } catch (error) {
    console.error('Create page error:', error);
    res.status(500).json({ error: 'Failed to create page' });
  }
});

// 获取页面详情
router.get('/:id', authenticate, requirePermission('project:read'), (req: AuthRequest, res: Response) => {
  try {
    const page = db.prepare('SELECT * FROM pages WHERE id = ?').get(req.params.id) as any;
    
    if (!page) {
      return res.status(404).json({ error: 'Page not found' });
    }
    
    // 验证项目权限
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(page.project_id) as any;
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    // 获取组件
    const components = db.prepare('SELECT * FROM components WHERE page_id = ? ORDER BY z_index').all(page.id);
    
    const pageWithComponents = {
      ...page,
      canvasConfig: JSON.parse(page.canvas_config),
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
    
    res.json(pageWithComponents);
  } catch (error) {
    console.error('Get page error:', error);
    res.status(500).json({ error: 'Failed to get page' });
  }
});

// 更新页面
router.put('/:id', authenticate, requirePermission('project:write'), (req: AuthRequest, res: Response) => {
  try {
    const { name, slug, canvasConfig, isHome } = req.body;
    const pageId = req.params.id;
    
    const page = db.prepare('SELECT * FROM pages WHERE id = ?').get(pageId) as any;
    if (!page) {
      return res.status(404).json({ error: 'Page not found' });
    }
    
    // 验证项目权限
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(page.project_id) as any;
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    // 如果设为首页，先取消其他首页
    if (isHome) {
      db.prepare('UPDATE pages SET is_home = 0 WHERE project_id = ?').run(page.project_id);
    }
    
    db.prepare(`
      UPDATE pages SET 
        name = COALESCE(?, name),
        slug = COALESCE(?, slug),
        canvas_config = COALESCE(?, canvas_config),
        is_home = COALESCE(?, is_home),
        updated_at = datetime('now')
      WHERE id = ?
    `).run(
      name,
      slug,
      canvasConfig ? JSON.stringify(canvasConfig) : null,
      isHome ? 1 : 0,
      pageId
    );
    
    logOperation(req.user!.userId, req.user!.tenantId, 'page.update', 'page', pageId, { name });
    
    const updatedPage = db.prepare('SELECT * FROM pages WHERE id = ?').get(pageId);
    res.json(updatedPage);
  } catch (error) {
    console.error('Update page error:', error);
    res.status(500).json({ error: 'Failed to update page' });
  }
});

// 删除页面
router.delete('/:id', authenticate, requirePermission('project:write'), (req: AuthRequest, res: Response) => {
  try {
    const pageId = req.params.id;
    
    const page = db.prepare('SELECT * FROM pages WHERE id = ?').get(pageId) as any;
    if (!page) {
      return res.status(404).json({ error: 'Page not found' });
    }
    
    // 验证项目权限
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(page.project_id) as any;
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    // 检查是否是最后一页
    const pageCount = db.prepare('SELECT COUNT(*) as count FROM pages WHERE project_id = ?').get(page.project_id) as any;
    if (pageCount.count <= 1) {
      return res.status(400).json({ error: 'Cannot delete the last page' });
    }
    
    db.prepare('DELETE FROM pages WHERE id = ?').run(pageId);
    
    logOperation(req.user!.userId, req.user!.tenantId, 'page.delete', 'page', pageId);
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete page error:', error);
    res.status(500).json({ error: 'Failed to delete page' });
  }
});

// 复制页面
router.post('/:id/duplicate', authenticate, requirePermission('project:write'), (req: AuthRequest, res: Response) => {
  try {
    const originalPageId = req.params.id;
    const { name } = req.body;
    
    const originalPage = db.prepare('SELECT * FROM pages WHERE id = ?').get(originalPageId) as any;
    if (!originalPage) {
      return res.status(404).json({ error: 'Page not found' });
    }
    
    // 验证项目权限
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(originalPage.project_id) as any;
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const newPageId = uuidv4();
    
    db.prepare(`
      INSERT INTO pages (id, project_id, name, slug, canvas_config, is_home)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      newPageId,
      originalPage.project_id,
      name || `${originalPage.name} (副本)`,
      `${originalPage.slug}-copy`,
      originalPage.canvas_config,
      0
    );
    
    // 复制组件
    const components = db.prepare('SELECT * FROM components WHERE page_id = ?').all(originalPageId);
    
    for (const comp of components as any[]) {
      db.prepare(`
        INSERT INTO components (id, page_id, parent_id, name, type, category, transform, props, style, animations, events, data_binding, locked, visible, z_index)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        uuidv4(),
        newPageId,
        null,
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
    
    logOperation(req.user!.userId, req.user!.tenantId, 'page.duplicate', 'page', newPageId, { originalPageId });
    
    const newPage = db.prepare('SELECT * FROM pages WHERE id = ?').get(newPageId);
    res.status(201).json(newPage);
  } catch (error) {
    console.error('Duplicate page error:', error);
    res.status(500).json({ error: 'Failed to duplicate page' });
  }
});

export { router as pageRouter };
