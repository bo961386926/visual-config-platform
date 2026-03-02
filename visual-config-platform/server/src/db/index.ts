import initSqlJs, { Database as SqlJsDatabase } from 'sql.js';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, '../../data/visualforge.db');

// 确保 data 目录存在
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// 初始化 SQL.js
const SQL = await initSqlJs();

// 加载或创建数据库
let dbBuffer: Buffer | null = null;
if (fs.existsSync(dbPath)) {
  dbBuffer = fs.readFileSync(dbPath);
}

export const db: SqlJsDatabase = dbBuffer ? new SQL.Database(dbBuffer) : new SQL.Database();

// 保存数据库到文件
export function saveDatabase(): void {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(dbPath, buffer);
}

// 定期保存 (每30秒)
setInterval(saveDatabase, 30000);

// 优雅退出时保存
process.on('exit', saveDatabase);
process.on('SIGINT', () => {
  saveDatabase();
  process.exit(0);
});

// 辅助函数 - 模拟 better-sqlite3 API
export function prepare(sql: string) {
  return {
    run: (...params: any[]) => {
      db.run(sql, params);
      saveDatabase();
      return { changes: db.getRowsModified() };
    },
    get: (...params: any[]) => {
      const stmt = db.prepare(sql);
      stmt.bind(params);
      if (stmt.step()) {
        const row = stmt.getAsObject();
        stmt.free();
        return row;
      }
      stmt.free();
      return undefined;
    },
    all: (...params: any[]) => {
      const results: any[] = [];
      const stmt = db.prepare(sql);
      if (params.length > 0) {
        stmt.bind(params);
      }
      while (stmt.step()) {
        results.push(stmt.getAsObject());
      }
      stmt.free();
      return results;
    }
  };
}

// 创建所有表
db.run(`
  -- 租户表
  CREATE TABLE IF NOT EXISTS tenants (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT UNIQUE NOT NULL,
    status TEXT DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
    config TEXT DEFAULT '{}',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )
`);

db.run(`
  -- 用户表
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    tenant_id TEXT DEFAULT 'default',
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    role TEXT DEFAULT 'viewer' CHECK(role IN ('admin', 'editor', 'viewer')),
    status TEXT DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
    permissions TEXT DEFAULT '[]',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
  )
`);

db.run(`
  -- 项目表
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    tenant_id TEXT DEFAULT 'default',
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('configuration', 'dashboard', 'screen')),
    description TEXT,
    thumbnail TEXT,
    canvas_width INTEGER DEFAULT 1920,
    canvas_height INTEGER DEFAULT 1080,
    background_config TEXT DEFAULT '{}',
    settings TEXT DEFAULT '{}',
    created_by TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
  )
`);

db.run(`
  -- 页面表
  CREATE TABLE IF NOT EXISTS pages (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    slug TEXT,
    canvas_config TEXT NOT NULL DEFAULT '{}',
    settings TEXT DEFAULT '{}',
    parent_id TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
  )
`);

db.run(`
  -- 组件表
  CREATE TABLE IF NOT EXISTS components (
    id TEXT PRIMARY KEY,
    page_id TEXT NOT NULL,
    parent_id TEXT,
    component_type TEXT NOT NULL,
    name TEXT NOT NULL,
    position TEXT NOT NULL,
    props TEXT DEFAULT '{}',
    styles TEXT DEFAULT '{}',
    animations TEXT DEFAULT '[]',
    events TEXT DEFAULT '[]',
    data_binding TEXT DEFAULT '{}',
    lock_status TEXT DEFAULT 'unlocked',
    visible INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE
  )
`);

db.run(`
  -- 数据源表
  CREATE TABLE IF NOT EXISTS data_sources (
    id TEXT PRIMARY KEY,
    tenant_id TEXT DEFAULT 'default',
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    config TEXT NOT NULL,
    credentials TEXT,
    status TEXT DEFAULT 'disconnected',
    created_by TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
  )
`);

db.run(`
  -- 模板表
  CREATE TABLE IF NOT EXISTS templates (
    id TEXT PRIMARY KEY,
    tenant_id TEXT DEFAULT 'default',
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    category TEXT,
    thumbnail TEXT,
    content TEXT NOT NULL,
    is_public INTEGER DEFAULT 0,
    usage_count INTEGER DEFAULT 0,
    created_by TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
  )
`);

db.run(`
  -- 发布记录表
  CREATE TABLE IF NOT EXISTS releases (
    id TEXT PRIMARY KEY,
    page_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    version TEXT NOT NULL,
    release_type TEXT NOT NULL,
    config TEXT NOT NULL,
    release_url TEXT,
    embed_code TEXT,
    status TEXT DEFAULT 'published',
    password TEXT,
    expires_at TEXT,
    created_by TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE
  )
`);

db.run(`
  -- 操作日志表
  CREATE TABLE IF NOT EXISTS operation_logs (
    id TEXT PRIMARY KEY,
    tenant_id TEXT DEFAULT 'default',
    user_id TEXT,
    action TEXT NOT NULL,
    resource_type TEXT,
    resource_id TEXT,
    details TEXT DEFAULT '{}',
    ip_address TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )
`);

saveDatabase();
console.log('✅ Database initialized');
