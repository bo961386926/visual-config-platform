import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index.js';
import { authenticate, requirePermission, logOperation, type AuthRequest } from '../middleware/auth.js';
import { dataCollector } from '../services/dataCollector.js';

const router = Router();

// 获取数据源列表
router.get('/', authenticate, (req: AuthRequest, res: Response) => {
  try {
    const { tenantId, projectId, type, status } = req.query;
    
    let query = 'SELECT * FROM data_sources WHERE 1=1';
    const params: any[] = [];
    
    if (req.user!.role !== 'admin') {
      query += ' AND tenant_id = ?';
      params.push(req.user!.tenantId);
    } else if (tenantId) {
      query += ' AND tenant_id = ?';
      params.push(tenantId);
    }
    
    if (projectId) {
      query += ' AND project_id = ?';
      params.push(projectId);
    }
    
    if (type) {
      query += ' AND type = ?';
      params.push(type);
    }
    
    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }
    
    query += ' ORDER BY created_at DESC';
    
    const dataSources = db.prepare(query).all(...params);
    
    const parsed = dataSources.map((ds: any) => ({
      ...ds,
      config: JSON.parse(ds.config)
    }));
    
    res.json(parsed);
  } catch (error) {
    console.error('Get data sources error:', error);
    res.status(500).json({ error: 'Failed to get data sources' });
  }
});

// 创建数据源
router.post('/', authenticate, requirePermission('data_source:write'), (req: AuthRequest, res: Response) => {
  try {
    const { name, type, config, projectId } = req.body;
    
    if (!name || !type || !config) {
      return res.status(400).json({ error: 'Name, type, and config are required' });
    }
    
    const id = uuidv4();
    
    db.prepare(`
      INSERT INTO data_sources (id, tenant_id, project_id, name, type, config, status, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.user!.tenantId,
      projectId || null,
      name,
      type,
      JSON.stringify(config),
      'disconnected',
      req.user!.userId
    );
    
    logOperation(req.user!.userId, req.user!.tenantId, 'datasource.create', 'data_source', id, { name, type });
    
    const dataSource = db.prepare('SELECT * FROM data_sources WHERE id = ?').get(id);
    res.status(201).json({
      ...dataSource,
      config: JSON.parse((dataSource as any).config)
    });
  } catch (error) {
    console.error('Create data source error:', error);
    res.status(500).json({ error: 'Failed to create data source' });
  }
});

// 获取数据源详情
router.get('/:id', authenticate, requirePermission('data_source:read'), (req: AuthRequest, res: Response) => {
  try {
    const dataSource = db.prepare('SELECT * FROM data_sources WHERE id = ?').get(req.params.id) as any;
    
    if (!dataSource) {
      return res.status(404).json({ error: 'Data source not found' });
    }
    
    if (req.user!.role !== 'admin' && dataSource.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    res.json({
      ...dataSource,
      config: JSON.parse(dataSource.config)
    });
  } catch (error) {
    console.error('Get data source error:', error);
    res.status(500).json({ error: 'Failed to get data source' });
  }
});

// 更新数据源
router.put('/:id', authenticate, requirePermission('data_source:write'), (req: AuthRequest, res: Response) => {
  try {
    const { name, type, config, status } = req.body;
    const dataSourceId = req.params.id;
    
    const existing = db.prepare('SELECT * FROM data_sources WHERE id = ?').get(dataSourceId) as any;
    if (!existing) {
      return res.status(404).json({ error: 'Data source not found' });
    }
    
    if (req.user!.role !== 'admin' && existing.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    db.prepare(`
      UPDATE data_sources SET 
        name = COALESCE(?, name),
        type = COALESCE(?, type),
        config = COALESCE(?, config),
        status = COALESCE(?, status),
        updated_at = datetime('now')
      WHERE id = ?
    `).run(
      name,
      type,
      config ? JSON.stringify(config) : null,
      status,
      dataSourceId
    );
    
    logOperation(req.user!.userId, req.user!.tenantId, 'datasource.update', 'data_source', dataSourceId, { name });
    
    const dataSource = db.prepare('SELECT * FROM data_sources WHERE id = ?').get(dataSourceId);
    res.json({
      ...dataSource,
      config: JSON.parse((dataSource as any).config)
    });
  } catch (error) {
    console.error('Update data source error:', error);
    res.status(500).json({ error: 'Failed to update data source' });
  }
});

// 删除数据源
router.delete('/:id', authenticate, requirePermission('data_source:delete'), (req: AuthRequest, res: Response) => {
  try {
    const dataSourceId = req.params.id;
    
    const existing = db.prepare('SELECT * FROM data_sources WHERE id = ?').get(dataSourceId) as any;
    if (!existing) {
      return res.status(404).json({ error: 'Data source not found' });
    }
    
    if (req.user!.role !== 'admin' && existing.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    // 断开连接
    dataCollector.disconnect(dataSourceId);
    
    db.prepare('DELETE FROM data_sources WHERE id = ?').run(dataSourceId);
    
    logOperation(req.user!.userId, req.user!.tenantId, 'datasource.delete', 'data_source', dataSourceId);
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete data source error:', error);
    res.status(500).json({ error: 'Failed to delete data source' });
  }
});

// 连接数据源
router.post('/:id/connect', authenticate, requirePermission('data_source:write'), async (req: AuthRequest, res: Response) => {
  try {
    const dataSourceId = req.params.id;
    
    const dataSource = db.prepare('SELECT * FROM data_sources WHERE id = ?').get(dataSourceId) as any;
    if (!dataSource) {
      return res.status(404).json({ error: 'Data source not found' });
    }
    
    if (req.user!.role !== 'admin' && dataSource.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    const result = await dataCollector.connect({
      id: dataSource.id,
      type: dataSource.type,
      config: JSON.parse(dataSource.config)
    });
    
    if (result.success) {
      db.prepare('UPDATE data_sources SET status = ?, updated_at = datetime("now") WHERE id = ?')
        .run('connected', dataSourceId);
    } else {
      db.prepare('UPDATE data_sources SET status = ?, updated_at = datetime("now") WHERE id = ?')
        .run('error', dataSourceId);
    }
    
    logOperation(req.user!.userId, req.user!.tenantId, 'datasource.connect', 'data_source', dataSourceId, { success: result.success });
    
    res.json(result);
  } catch (error) {
    console.error('Connect data source error:', error);
    res.status(500).json({ error: 'Failed to connect data source' });
  }
});

// 断开数据源
router.post('/:id/disconnect', authenticate, requirePermission('data_source:write'), (req: AuthRequest, res: Response) => {
  try {
    const dataSourceId = req.params.id;
    
    const dataSource = db.prepare('SELECT * FROM data_sources WHERE id = ?').get(dataSourceId) as any;
    if (!dataSource) {
      return res.status(404).json({ error: 'Data source not found' });
    }
    
    if (req.user!.role !== 'admin' && dataSource.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    dataCollector.disconnect(dataSourceId);
    
    db.prepare('UPDATE data_sources SET status = ?, updated_at = datetime("now") WHERE id = ?')
      .run('disconnected', dataSourceId);
    
    logOperation(req.user!.userId, req.user!.tenantId, 'datasource.disconnect', 'data_source', dataSourceId);
    
    res.json({ success: true });
  } catch (error) {
    console.error('Disconnect data source error:', error);
    res.status(500).json({ error: 'Failed to disconnect data source' });
  }
});

// 查询数据
router.post('/:id/query', authenticate, requirePermission('data_source:read'), async (req: AuthRequest, res: Response) => {
  try {
    const dataSourceId = req.params.id;
    const { query: queryParams } = req.body;
    
    const dataSource = db.prepare('SELECT * FROM data_sources WHERE id = ?').get(dataSourceId) as any;
    if (!dataSource) {
      return res.status(404).json({ error: 'Data source not found' });
    }
    
    if (req.user!.role !== 'admin' && dataSource.tenant_id !== req.user!.tenantId) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    
    if (dataSource.status !== 'connected') {
      return res.status(400).json({ error: 'Data source is not connected' });
    }
    
    const data = await dataCollector.query(dataSourceId, queryParams);
    
    res.json(data);
  } catch (error) {
    console.error('Query data source error:', error);
    res.status(500).json({ error: 'Failed to query data source' });
  }
});

export { router as dataSourceRouter };
