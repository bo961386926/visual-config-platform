import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import { authenticate, requirePermission, logOperation, type AuthRequest } from '../middleware/auth.js';

const router = Router();

// 获取组件列表
router.get('/', authenticate, (req: AuthRequest, res: Response) => {
  try {
    const { pageId } = req.query;
    
    if (!pageId) {
      return res.status(400).json({ error: 'Page ID is required' });
    }
    
    // 验证页面权限
    const page = db.prepare('SELECT * FROM pages WHERE id = ?').get(pageId) as any;
    if (!page) {
      return res.status(404).json({ error: 'Page not found' });
    }
    
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(page.project_id) as any;
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const components = db.prepare('SELECT * FROM components WHERE page_id = ? ORDER BY z_index').all(pageId);
    
    const parsedComponents = components.map((c: any) => ({
      ...c,
      transform: JSON.parse(c.transform),
      props: JSON.parse(c.props),
      style: JSON.parse(c.style),
      animations: JSON.parse(c.animations),
      events: JSON.parse(c.events),
      data_binding: JSON.parse(c.data_binding)
    }));
    
    res.json(parsedComponents);
  } catch (error) {
    console.error('Get components error:', error);
    res.status(500).json({ error: 'Failed to get components' });
  }
});

// 批量保存组件 (用于编辑器保存)
router.post('/batch', authenticate, requirePermission('project:write'), (req: AuthRequest, res: Response) => {
  try {
    const { pageId, components } = req.body;
    
    if (!pageId || !Array.isArray(components)) {
      return res.status(400).json({ error: 'Page ID and components array are required' });
    }
    
    // 验证页面权限
    const page = db.prepare('SELECT * FROM pages WHERE id = ?').get(pageId) as any;
    if (!page) {
      return res.status(404).json({ error: 'Page not found' });
    }
    
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(page.project_id) as any;
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    // 删除现有组件
    db.prepare('DELETE FROM components WHERE page_id = ?').run(pageId);
    
    // 批量插入
    const insertStmt = db.prepare(`
      INSERT INTO components (id, page_id, parent_id, name, type, category, transform, props, style, animations, events, data_binding, locked, visible, z_index)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const insertMany = db.transaction((comps: any[]) => {
      for (const comp of comps) {
        insertStmt.run(
          comp.id || uuidv4(),
          pageId,
          comp.parentId || null,
          comp.name,
          comp.type,
          comp.category,
          JSON.stringify(comp.transform || {}),
          JSON.stringify(comp.props || {}),
          JSON.stringify(comp.style || {}),
          JSON.stringify(comp.animations || []),
          JSON.stringify(comp.events || []),
          JSON.stringify(comp.dataBinding || {}),
          comp.locked ? 1 : 0,
          comp.visible !== false ? 1 : 0,
          comp.zIndex || 0
        );
      }
    });
    
    insertMany(components);
    
    // 更新项目更新时间
    db.prepare('UPDATE projects SET updated_at = datetime("now") WHERE id = ?').run(page.project_id);
    
    logOperation(req.user!.userId, req.user!.tenantId, 'component.batchSave', 'component', pageId, { count: components.length });
    
    res.json({ message: 'Components saved successfully', count: components.length });
  } catch (error) {
    console.error('Batch save components error:', error);
    res.status(500).json({ error: 'Failed to save components' });
  }
});

// 创建组件
router.post('/', authenticate, requirePermission('project:write'), (req: AuthRequest, res: Response) => {
  try {
    const { pageId, name, type, category, transform, props, style, animations, events, dataBinding, locked, visible, zIndex } = req.body;
    
    if (!pageId || !name || !type) {
      return res.status(400).json({ error: 'Page ID, name, and type are required' });
    }
    
    // 验证页面权限
    const page = db.prepare('SELECT * FROM pages WHERE id = ?').get(pageId) as any;
    if (!page) {
      return res.status(404).json({ error: 'Page not found' });
    }
    
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(page.project_id) as any;
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const componentId = uuidv4();
    
    db.prepare(`
      INSERT INTO components (id, page_id, name, type, category, transform, props, style, animations, events, data_binding, locked, visible, z_index)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      componentId,
      pageId,
      name,
      type,
      category || 'basic',
      JSON.stringify(transform || { x: 0, y: 0, width: 100, height: 100, rotation: 0 }),
      JSON.stringify(props || {}),
      JSON.stringify(style || {}),
      JSON.stringify(animations || []),
      JSON.stringify(events || []),
      JSON.stringify(dataBinding || {}),
      locked ? 1 : 0,
      visible !== false ? 1 : 0,
      zIndex || 0
    );
    
    logOperation(req.user!.userId, req.user!.tenantId, 'component.create', 'component', componentId, { pageId, name, type });
    
    const component = db.prepare('SELECT * FROM components WHERE id = ?').get(componentId);
    res.status(201).json(component);
  } catch (error) {
    console.error('Create component error:', error);
    res.status(500).json({ error: 'Failed to create component' });
  }
});

// 获取组件详情
router.get('/:id', authenticate, requirePermission('project:read'), (req: AuthRequest, res: Response) => {
  try {
    const component = db.prepare('SELECT * FROM components WHERE id = ?').get(req.params.id) as any;
    
    if (!component) {
      return res.status(404).json({ error: 'Component not found' });
    }
    
    // 验证页面权限
    const page = db.prepare('SELECT * FROM pages WHERE id = ?').get(component.page_id) as any;
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(page.project_id) as any;
    
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    res.json({
      ...component,
      transform: JSON.parse(component.transform),
      props: JSON.parse(component.props),
      style: JSON.parse(component.style),
      animations: JSON.parse(component.animations),
      events: JSON.parse(component.events),
      data_binding: JSON.parse(component.data_binding)
    });
  } catch (error) {
    console.error('Get component error:', error);
    res.status(500).json({ error: 'Failed to get component' });
  }
});

// 更新组件
router.put('/:id', authenticate, requirePermission('project:write'), (req: AuthRequest, res: Response) => {
  try {
    const { name, type, category, transform, props, style, animations, events, dataBinding, locked, visible, zIndex } = req.body;
    const componentId = req.params.id;
    
    const component = db.prepare('SELECT * FROM components WHERE id = ?').get(componentId) as any;
    if (!component) {
      return res.status(404).json({ error: 'Component not found' });
    }
    
    // 验证页面权限
    const page = db.prepare('SELECT * FROM pages WHERE id = ?').get(component.page_id) as any;
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(page.project_id) as any;
    
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    db.prepare(`
      UPDATE components SET 
        name = COALESCE(?, name),
        type = COALESCE(?, type),
        category = COALESCE(?, category),
        transform = COALESCE(?, transform),
        props = COALESCE(?, props),
        style = COALESCE(?, style),
        animations = COALESCE(?, animations),
        events = COALESCE(?, events),
        data_binding = COALESCE(?, data_binding),
        locked = COALESCE(?, locked),
        visible = COALESCE(?, visible),
        z_index = COALESCE(?, z_index),
        updated_at = datetime('now')
      WHERE id = ?
    `).run(
      name,
      type,
      category,
      transform ? JSON.stringify(transform) : null,
      props ? JSON.stringify(props) : null,
      style ? JSON.stringify(style) : null,
      animations ? JSON.stringify(animations) : null,
      events ? JSON.stringify(events) : null,
      dataBinding ? JSON.stringify(dataBinding) : null,
      locked,
      visible,
      zIndex,
      componentId
    );
    
    // 更新项目更新时间
    db.prepare('UPDATE projects SET updated_at = datetime("now") WHERE id = ?').run(page.project_id);
    
    logOperation(req.user!.userId, req.user!.tenantId, 'component.update', 'component', componentId, { name });
    
    const updatedComponent = db.prepare('SELECT * FROM components WHERE id = ?').get(componentId);
    res.json(updatedComponent);
  } catch (error) {
    console.error('Update component error:', error);
    res.status(500).json({ error: 'Failed to update component' });
  }
});

// 删除组件
router.delete('/:id', authenticate, requirePermission('project:write'), (req: AuthRequest, res: Response) => {
  try {
    const componentId = req.params.id;
    
    const component = db.prepare('SELECT * FROM components WHERE id = ?').get(componentId) as any;
    if (!component) {
      return res.status(404).json({ error: 'Component not found' });
    }
    
    // 验证页面权限
    const page = db.prepare('SELECT * FROM pages WHERE id = ?').get(component.page_id) as any;
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(page.project_id) as any;
    
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    db.prepare('DELETE FROM components WHERE id = ?').run(componentId);
    
    // 更新项目更新时间
    db.prepare('UPDATE projects SET updated_at = datetime("now") WHERE id = ?').run(page.project_id);
    
    logOperation(req.user!.userId, req.user!.tenantId, 'component.delete', 'component', componentId);
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete component error:', error);
    res.status(500).json({ error: 'Failed to delete component' });
  }
});

// 批量删除组件
router.post('/batch-delete', authenticate, requirePermission('project:write'), (req: AuthRequest, res: Response) => {
  try {
    const { componentIds } = req.body;
    
    if (!Array.isArray(componentIds) || componentIds.length === 0) {
      return res.status(400).json({ error: 'Component IDs array is required' });
    }
    
    // 验证权限 - 检查第一个组件的页面
    const firstComponent = db.prepare('SELECT * FROM components WHERE id = ?').get(componentIds[0]) as any;
    if (!firstComponent) {
      return res.status(404).json({ error: 'Component not found' });
    }
    
    const page = db.prepare('SELECT * FROM pages WHERE id = ?').get(firstComponent.page_id) as any;
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(page.project_id) as any;
    
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const placeholders = componentIds.map(() => '?').join(',');
    db.prepare(`DELETE FROM components WHERE id IN (${placeholders})`).run(...componentIds);
    
    // 更新项目更新时间
    db.prepare('UPDATE projects SET updated_at = datetime("now") WHERE id = ?').run(page.project_id);
    
    logOperation(req.user!.userId, req.user!.tenantId, 'component.batchDelete', 'component', null, { count: componentIds.length });
    
    res.json({ message: 'Components deleted successfully', count: componentIds.length });
  } catch (error) {
    console.error('Batch delete components error:', error);
    res.status(500).json({ error: 'Failed to delete components' });
  }
});

export { router as componentRouter };
