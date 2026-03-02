import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import { authenticate, requirePermission, logOperation, type AuthRequest } from '../middleware/auth.js';
import fs from 'fs';
import path from 'path';

const router = Router();

// 获取发布记录列表
router.get('/', authenticate, (req: AuthRequest, res: Response) => {
  try {
    const { projectId, status, page = 1, limit = 20 } = req.query;
    
    let query = 'SELECT * FROM publish_records WHERE 1=1';
    const params: any[] = [];
    
    if (projectId) {
      query += ' AND project_id = ?';
      params.push(projectId);
    }
    
    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }
    
    query += ' ORDER BY created_at DESC';
    
    const offset = (Number(page) - 1) * Number(limit);
    query += ' LIMIT ? OFFSET ?';
    params.push(Number(limit), offset);
    
    const records = db.prepare(query).all(...params);
    
    res.json(records.map((r: any) => ({
      ...r,
      publishConfig: JSON.parse(r.publish_config)
    })));
  } catch (error) {
    console.error('Get publish records error:', error);
    res.status(500).json({ error: 'Failed to get publish records' });
  }
});

// 发布项目
router.post('/', authenticate, requirePermission('page:publish'), async (req: AuthRequest, res: Response) => {
  try {
    const { projectId, version, publishType, publishConfig } = req.body;
    
    if (!projectId) {
      return res.status(400).json({ error: 'Project ID is required' });
    }
    
    // 验证项目
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const recordId = uuidv4();
    const publishVersion = version || `v${Date.now()}`;
    
    // 创建发布记录
    db.prepare(`
      INSERT INTO publish_records (id, project_id, version, publish_type, publish_config, status, published_by, published_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      recordId,
      projectId,
      publishVersion,
      publishType || 'full',
      JSON.stringify(publishConfig || {}),
      'pending',
      req.user!.userId,
      new Date().toISOString()
    );
    
    // 尝试发布
    try {
      // 生成发布内容
      const pages = db.prepare('SELECT * FROM pages WHERE project_id = ?').all(projectId);
      const publishData = {
        project: {
          id: project.id,
          name: project.name,
          type: project.type,
          canvasWidth: project.canvas_width,
          canvasHeight: project.canvas_height
        },
        pages: pages.map((page: any) => {
          const components = db.prepare('SELECT * FROM components WHERE page_id = ? ORDER BY z_index').all(page.id);
          return {
            id: page.id,
            name: page.name,
            slug: page.slug,
            canvasConfig: JSON.parse(page.canvas_config),
            components: components.map((c: any) => ({
              id: c.id,
              name: c.name,
              type: c.type,
              category: c.category,
              transform: JSON.parse(c.transform),
              props: JSON.parse(c.props),
              style: JSON.parse(c.style),
              animations: JSON.parse(c.animations),
              events: JSON.parse(c.events),
              visible: c.visible === 1,
              locked: c.locked === 1
            }))
          };
        }),
        publishedAt: new Date().toISOString(),
        version: publishVersion
      };
      
      // 保存发布文件
      const publishDir = path.join(process.cwd(), 'public/projects', projectId);
      if (!fs.existsSync(publishDir)) {
        fs.mkdirSync(publishDir, { recursive: true });
      }
      
      const publishFile = path.join(publishDir, `${publishVersion}.json`);
      fs.writeFileSync(publishFile, JSON.stringify(publishData, null, 2));
      
      // 保存 latest 版本
      const latestFile = path.join(publishDir, 'latest.json');
      fs.writeFileSync(latestFile, JSON.stringify(publishData, null, 2));
      
      // 更新项目状态
      db.prepare('UPDATE projects SET status = ?, updated_at = datetime("now") WHERE id = ?')
        .run('published', projectId);
      
      // 更新发布记录
      db.prepare(`
        UPDATE publish_records SET status = ?, published_at = ?
        WHERE id = ?
      `).run('success', new Date().toISOString(), recordId);
      
      logOperation(req.user!.userId, req.user!.tenantId, 'project.publish', 'project', projectId, { version: publishVersion });
      
      res.json({
        id: recordId,
        version: publishVersion,
        status: 'success',
        publishUrl: `/projects/${projectId}/latest.json`,
        publishedAt: new Date().toISOString()
      });
    } catch (publishError: any) {
      // 发布失败
      db.prepare(`
        UPDATE publish_records SET status = ?, error_message = ?
        WHERE id = ?
      `).run('failed', publishError.message, recordId);
      
      res.status(500).json({ error: 'Publish failed', message: publishError.message });
    }
  } catch (error) {
    console.error('Publish project error:', error);
    res.status(500).json({ error: 'Failed to publish project' });
  }
});

// 获取发布详情
router.get('/:id', authenticate, requirePermission('project:read'), (req: AuthRequest, res: Response) => {
  try {
    const record = db.prepare('SELECT * FROM publish_records WHERE id = ?').get(req.params.id) as any;
    
    if (!record) {
      return res.status(404).json({ error: 'Publish record not found' });
    }
    
    // 验证项目权限
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(record.project_id) as any;
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    res.json({
      ...record,
      publishConfig: JSON.parse(record.publish_config)
    });
  } catch (error) {
    console.error('Get publish record error:', error);
    res.status(500).json({ error: 'Failed to get publish record' });
  }
});

// 回滚到指定版本
router.post('/:id/rollback', authenticate, requirePermission('page:publish'), (req: AuthRequest, res: Response) => {
  try {
    const recordId = req.params.id;
    
    const record = db.prepare('SELECT * FROM publish_records WHERE id = ?').get(recordId) as any;
    if (!record) {
      return res.status(404).json({ error: 'Publish record not found' });
    }
    
    if (record.status !== 'success') {
      return res.status(400).json({ error: 'Cannot rollback a failed publish' });
    }
    
    // 验证项目权限
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(record.project_id) as any;
    if (req.user!.role !== 'admin' && project.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    // 读取发布文件
    const publishDir = path.join(process.cwd(), 'public/projects', record.project_id);
    const publishFile = path.join(publishDir, `${record.version}.json`);
    
    if (!fs.existsSync(publishFile)) {
      return res.status(404).json({ error: 'Published file not found' });
    }
    
    const publishData = JSON.parse(fs.readFileSync(publishFile, 'utf-8'));
    
    // 恢复页面和组件
    for (const page of publishData.pages) {
      // 更新页面
      db.prepare(`
        UPDATE pages SET canvas_config = ?, updated_at = datetime("now")
        WHERE id = ?
      `).run(JSON.stringify(page.canvasConfig), page.id);
      
      // 删除旧组件
      db.prepare('DELETE FROM components WHERE page_id = ?').run(page.id);
      
      // 插入组件
      const insertStmt = db.prepare(`
        INSERT INTO components (id, page_id, name, type, category, transform, props, style, animations, events, data_binding, locked, visible, z_index)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      for (const comp of page.components) {
        insertStmt.run(
          comp.id,
          page.id,
          comp.name,
          comp.type,
          comp.category,
          JSON.stringify(comp.transform),
          JSON.stringify(comp.props),
          JSON.stringify(comp.style),
          JSON.stringify(comp.animations || []),
          JSON.stringify(comp.events || []),
          JSON.stringify(comp.dataBinding || {}),
          comp.locked ? 1 : 0,
          comp.visible ? 1 : 0,
          comp.zIndex || 0
        );
      }
    }
    
    logOperation(req.user!.userId, req.user!.tenantId, 'project.rollback', 'project', record.project_id, { version: record.version });
    
    res.json({ message: 'Rollback successful', version: record.version });
  } catch (error) {
    console.error('Rollback error:', error);
    res.status(500).json({ error: 'Failed to rollback' });
  }
});

// 获取已发布项目内容 (公开访问)
router.get('/preview/:projectId', (req: AuthRequest, res: Response) => {
  try {
    const { projectId, version } = req.params;
    
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    if (project.status !== 'published') {
      return res.status(400).json({ error: 'Project is not published' });
    }
    
    const publishDir = path.join(process.cwd(), 'public/projects', projectId);
    let publishFile: string;
    
    if (version) {
      publishFile = path.join(publishDir, `${version}.json`);
    } else {
      publishFile = path.join(publishDir, 'latest.json');
    }
    
    if (!fs.existsSync(publishFile)) {
      return res.status(404).json({ error: 'Published version not found' });
    }
    
    const publishData = JSON.parse(fs.readFileSync(publishFile, 'utf-8'));
    res.json(publishData);
  } catch (error) {
    console.error('Preview publish error:', error);
    res.status(500).json({ error: 'Failed to preview project' });
  }
});

export { router as publishRouter };
