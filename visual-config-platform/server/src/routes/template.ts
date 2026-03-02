import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import { authenticate, requirePermission, logOperation, type AuthRequest } from '../middleware/auth.js';

const router = Router();

// 获取模板列表
router.get('/', authenticate, (req: AuthRequest, res: Response) => {
  try {
    const { tenantId, category, isPublic, page = 1, limit = 20 } = req.query;
    
    let query = 'SELECT * FROM templates WHERE 1=1';
    const params: any[] = [];
    
    // 公开模板或自己创建的
    if (req.user!.role !== 'admin') {
      query += ' AND (tenant_id = ? OR is_public = 1)';
      params.push(req.user!.tenantId);
    } else if (tenantId) {
      query += ' AND tenant_id = ?';
      params.push(tenantId);
    }
    
    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }
    
    if (isPublic !== undefined) {
      query += ' AND is_public = ?';
      params.push(isPublic === 'true' ? 1 : 0);
    }
    
    query += ' ORDER BY created_at DESC';
    
    const offset = (Number(page) - 1) * Number(limit);
    query += ' LIMIT ? OFFSET ?';
    params.push(Number(limit), offset);
    
    const templates = db.prepare(query).all(...params);
    
    res.json(templates.map((t: any) => ({
      ...t,
      content: undefined, // 不返回完整内容
      isPublic: t.is_public === 1
    })));
  } catch (error) {
    console.error('Get templates error:', error);
    res.status(500).json({ error: 'Failed to get templates' });
  }
});

// 获取模板详情
router.get('/:id', authenticate, (req: AuthRequest, res: Response) => {
  try {
    const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(req.params.id) as any;
    
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }
    
    // 检查权限
    if (!template.is_public && req.user!.role !== 'admin' && template.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    res.json({
      ...template,
      content: JSON.parse(template.content),
      isPublic: template.is_public === 1
    });
  } catch (error) {
    console.error('Get template error:', error);
    res.status(500).json({ error: 'Failed to get template' });
  }
});

// 创建模板
router.post('/', authenticate, requirePermission('template:write'), (req: AuthRequest, res: Response) => {
  try {
    const { name, description, category, thumbnail, content, isPublic } = req.body;
    
    if (!name || !content) {
      return res.status(400).json({ error: 'Name and content are required' });
    }
    
    const id = uuidv4();
    
    db.prepare(`
      INSERT INTO templates (id, tenant_id, name, description, category, thumbnail, content, is_public, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.user!.tenantId,
      name,
      description || null,
      category || null,
      thumbnail || null,
      JSON.stringify(content),
      isPublic ? 1 : 0,
      req.user!.userId
    );
    
    logOperation(req.user!.userId, req.user!.tenantId, 'template.create', 'template', id, { name, category });
    
    const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(id);
    res.status(201).json({
      ...template,
      content: JSON.parse((template as any).content),
      isPublic: (template as any).is_public === 1
    });
  } catch (error) {
    console.error('Create template error:', error);
    res.status(500).json({ error: 'Failed to create template' });
  }
});

// 更新模板
router.put('/:id', authenticate, requirePermission('template:write'), (req: AuthRequest, res: Response) => {
  try {
    const { name, description, category, thumbnail, content, isPublic } = req.body;
    const templateId = req.params.id;
    
    const existing = db.prepare('SELECT * FROM templates WHERE id = ?').get(templateId) as any;
    if (!existing) {
      return res.status(404).json({ error: 'Template not found' });
    }
    
    if (req.user!.role !== 'admin' && existing.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    db.prepare(`
      UPDATE templates SET 
        name = COALESCE(?, name),
        description = COALESCE(?, description),
        category = COALESCE(?, category),
        thumbnail = COALESCE(?, thumbnail),
        content = COALESCE(?, content),
        is_public = COALESCE(?, is_public),
        updated_at = datetime('now')
      WHERE id = ?
    `).run(
      name,
      description,
      category,
      thumbnail,
      content ? JSON.stringify(content) : null,
      isPublic !== undefined ? (isPublic ? 1 : 0) : null,
      templateId
    );
    
    logOperation(req.user!.userId, req.user!.tenantId, 'template.update', 'template', templateId, { name });
    
    const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(templateId);
    res.json({
      ...template,
      content: JSON.parse((template as any).content),
      isPublic: (template as any).is_public === 1
    });
  } catch (error) {
    console.error('Update template error:', error);
    res.status(500).json({ error: 'Failed to update template' });
  }
});

// 删除模板
router.delete('/:id', authenticate, requirePermission('template:delete'), (req: AuthRequest, res: Response) => {
  try {
    const templateId = req.params.id;
    
    const existing = db.prepare('SELECT * FROM templates WHERE id = ?').get(templateId);
    if (!existing) {
      return res.status(404).json({ error: 'Template not found' });
    }
    
    const template = existing as any;
    if (req.user!.role !== 'admin' && template.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    db.prepare('DELETE FROM templates WHERE id = ?').run(templateId);
    
    logOperation(req.user!.userId, req.user!.tenantId, 'template.delete', 'template', templateId);
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete template error:', error);
    res.status(500).json({ error: 'Failed to delete template' });
  }
});

// 使用模板创建项目
router.post('/:id/apply', authenticate, requirePermission('project:write'), (req: AuthRequest, res: Response) => {
  try {
    const templateId = req.params.id;
    const { projectName } = req.body;
    
    const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(templateId) as any;
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }
    
    // 检查权限
    if (!template.is_public && req.user!.role !== 'admin' && template.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const content = JSON.parse(template.content);
    
    // 创建项目
    const projectId = uuidv4();
    db.prepare(`
      INSERT INTO projects (id, name, type, description, canvas_width, canvas_height, tenant_id, created_by, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      projectId,
      projectName || `${template.name} 项目`,
      content.project?.type || 'dashboard',
      `基于模板 "${template.name}" 创建`,
      content.project?.canvasWidth || 1920,
      content.project?.canvasHeight || 1080,
      req.user!.tenantId,
      req.user!.userId,
      'draft'
    );
    
    // 复制页面
    if (content.pages && content.pages.length > 0) {
      for (const page of content.pages) {
        const pageId = uuidv4();
        
        db.prepare(`
          INSERT INTO pages (id, project_id, name, slug, canvas_config, is_home)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(
          pageId,
          projectId,
          page.name,
          page.slug,
          JSON.stringify(page.canvasConfig),
          page.isHome ? 1 : 0
        );
        
        // 复制组件
        if (page.components && page.components.length > 0) {
          for (const comp of page.components) {
            db.prepare(`
              INSERT INTO components (id, page_id, name, type, category, transform, props, style, animations, events, data_binding, locked, visible, z_index)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
              uuidv4(),
              pageId,
              comp.name,
              comp.type,
              comp.category,
              JSON.stringify(comp.transform),
              JSON.stringify(comp.props),
              JSON.stringify(comp.style),
              JSON.stringify(comp.animations || []),
              JSON.stringify(comp.events || []),
              JSON.stringify(comp.dataBinding || {}),
              comp.locked ? 1 : 1,
              comp.visible !== false ? 1 : 1,
              comp.zIndex || 0
            );
          }
        }
      }
    }
    
    // 增加模板使用次数
    db.prepare('UPDATE templates SET usage_count = usage_count + 1 WHERE id = ?').run(templateId);
    
    logOperation(req.user!.userId, req.user!.tenantId, 'template.apply', 'template', templateId, { projectId, projectName });
    
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    res.status(201).json(project);
  } catch (error) {
    console.error('Apply template error:', error);
    res.status(500).json({ error: 'Failed to apply template' });
  }
});

export { router as templateRouter };
