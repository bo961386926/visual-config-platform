# 可视化配置平台 - 技术规格说明书

## 1. 项目概述

**项目名称**: VisualForge - 可视化配置平台
**项目类型**: Web应用 (SaaS)
**核心功能**: 零代码/低代码方式创建组态图、数据看板、数据大屏
**目标用户**: 工业自动化工程师、运维人员、数据分析师、BI开发者

---

## 2. 技术架构

### 2.1 技术栈

```
┌─────────────────────────────────────────────────────────────────┐
│                        前端 (Frontend)                          │
├─────────────────────────────────────────────────────────────────┤
│  核心框架: React 18 + TypeScript                               │
│  状态管理: Zustand / Redux Toolkit                             │
│  拖拽引擎: @dnd-kit / react-dnd                               │
│  2D渲染: Konva.js / Fabric.js                                  │
│  3D渲染: Three.js / React-Three-Fiber                         │
│  图表库: ECharts / AntV G2 / Recharts                         │
│  地图: Leaflet / Mapbox / SuperMap                            │
│  UI组件: Ant Design 5 / Radix UI                              │
│  动画: Framer Motion / GSAP                                    │
│  构建工具: Vite                                                │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                        后端 (Backend)                            │
├─────────────────────────────────────────────────────────────────┤
│  核心框架: NestJS / Express                                    │
│  数据库: PostgreSQL (主库) + TimescaleDB (时序数据)            │
│  缓存: Redis                                                   │
│  消息队列: MQTT (EMQX) / Kafka                                │
│  WebSocket: Socket.io                                          │
│  文件存储: MinIO / 阿里云OSS                                   │
│  认证: JWT + SSO (LDAP/AD)                                    │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                      数据采集层 (Data Layer)                    │
├─────────────────────────────────────────────────────────────────┤
│  工业协议: Modbus TCP/RTU, OPC UA, Siemens S7                  │
│  网关对接: MQTT Broker, REST API                               │
│  数据库直连: MySQL, PostgreSQL, Redis, InfluxDB                │
│  视频集成: RTSP, GB28181, Hikvision SDK                        │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 系统架构图

```
┌────────────────────────────────────────────────────────────────────────────┐
│                                 客户端                                     │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐    │
│  │  组态编辑器  │  │  看板编辑器  │  │  大屏编辑器  │  │  预览/发布  │    │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘    │
└─────────┼────────────────┼────────────────┼────────────────┼────────────┘
          │                │                │                │
          └────────────────┴────────┬────────┴────────────────┘
                                   │ WebSocket/HTTP
┌──────────────────────────────────┼─────────────────────────────────────────┐
│                                  │          API 网关                      │
│                          ┌───────┴───────┐                                 │
│                          │   Nginx/Envoy  │                                 │
│                          └───────┬───────┘                                 │
└──────────────────────────────────┼─────────────────────────────────────────┘
                                   │
          ┌────────────────────────┼────────────────────────┐
          │                        │                        │
┌─────────┴─────────┐  ┌───────────┴───────────┐  ┌────────┴────────┐
│   用户权限服务    │  │    页面/组件服务       │  │   数据服务       │
│   (Auth Svc)     │  │   (Page Svc)          │  │   (Data Svc)    │
└─────────┬─────────┘  └───────────┬───────────┘  └────────┬────────┘
          │                        │                        │
          │              ┌─────────┴─────────┐              │
          │              │    文件服务        │              │
          │              │   (File Svc)      │              │
          │              └─────────┬─────────┘              │
          │                        │                        │
          └────────────────────────┼────────────────────────┘
                                   │
    ┌──────────────┬───────────────┼───────────────┬──────────────┐
    │              │               │               │              │
┌───┴───┐    ┌────┴────┐    ┌─────┴─────┐   ┌────┴────┐    ┌───┴───┐
│MySQL  │    │PostgreSQL│    │  Redis    │   │ MQTT    │    │ MinIO │
│主库   │    │时序库    │    │  缓存     │   │ Broker  │    │ 文件  │
└───────┘    └─────────┘    └───────────┘   └──────────┘    └───────┘
```

---

## 3. 数据库设计

### 3.1 核心表结构

```sql
-- 租户表
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    code VARCHAR(50) UNIQUE NOT NULL,
    status VARCHAR(20) DEFAULT 'active',
    config JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- 用户表
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id),
    username VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(20),
    role VARCHAR(50) DEFAULT 'viewer',
    status VARCHAR(20) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- 项目表
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id),
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) NOT NULL, -- 'configuration', 'dashboard', 'screen'
    description TEXT,
    thumbnail VARCHAR(500),
    canvas_width INTEGER DEFAULT 1920,
    canvas_height INTEGER DEFAULT 1080,
    background_config JSONB DEFAULT '{}',
    settings JSONB DEFAULT '{}',
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- 页面表
CREATE TABLE pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(50),
    canvas_config JSONB NOT NULL DEFAULT '{}',
    settings JSONB DEFAULT '{}',
    parent_id UUID REFERENCES pages(id),
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- 组件表
CREATE TABLE components (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    page_id UUID REFERENCES pages(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES components(id),
    component_type VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    position JSONB NOT NULL, -- {x, y, width, height, rotation, zIndex}
    props JSONB DEFAULT '{}',
    styles JSONB DEFAULT '{}',
    animations JSONB DEFAULT '[]',
    events JSONB DEFAULT '[]',
    data_binding JSONB DEFAULT '{}',
    lock_status VARCHAR(20) DEFAULT 'unlocked',
    visible BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- 数据源表
CREATE TABLE data_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id),
    name VARCHAR(100) NOT NULL,
    type VARCHAR(50) NOT NULL, -- 'mqtt', 'http', 'websocket', 'mysql', 'postgresql', 'redis', 'modbus'
    config JSONB NOT NULL, -- 连接配置
    credentials JSONB, -- 加密存储的凭证
    status VARCHAR(20) DEFAULT 'disconnected',
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- 数据绑定表
CREATE TABLE data_bindings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    component_id UUID REFERENCES components(id) ON DELETE CASCADE,
    data_source_id UUID REFERENCES data_sources(id),
    binding_type VARCHAR(20) DEFAULT 'realtime', -- 'realtime', 'polling', 'manual'
    refresh_interval INTEGER DEFAULT 5000, -- 毫秒
    transform_config JSONB DEFAULT '{}', -- 数据转换配置
    field_mapping JSONB DEFAULT '{}', -- 字段映射
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- 事件表
CREATE TABLE events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    component_id UUID REFERENCES components(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL, -- 'click', 'change', 'timer', 'data_change'
    action_type VARCHAR(50) NOT NULL, -- 'api', 'update_data', 'update_style', 'navigate', 'script'
    action_config JSONB NOT NULL,
    enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 模板表
CREATE TABLE templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id),
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) NOT NULL,
    category VARCHAR(50),
    thumbnail VARCHAR(500),
    content JSONB NOT NULL,
    is_public BOOLEAN DEFAULT FALSE,
    usage_count INTEGER DEFAULT 0,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW()
);

-- 发布记录表
CREATE TABLE releases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    page_id UUID REFERENCES pages(id) ON DELETE CASCADE,
    version VARCHAR(20) NOT NULL,
    release_type VARCHAR(20) NOT NULL, -- 'preview', 'production'
    config JSONB NOT NULL,
    release_url VARCHAR(500),
    status VARCHAR(20) DEFAULT 'published',
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW()
);

-- 操作日志表
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50),
    resource_id UUID,
    details JSONB,
    ip_address VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW()
);
```

---

## 4. 组件库设计

### 4.1 组件分类

```
components/
├── basic/                    # 基础组件
│   ├── text/                 # 文本
│   ├── image/                # 图片
│   ├── shape/                # 形状 (矩形、圆形、线条)
│   ├── icon/                 # 图标
│   ├── button/               # 按钮
│   └── input/                 # 输入框
│
├── chart/                    # 图表组件
│   ├── line/                 # 折线图
│   ├── bar/                  # 柱状图
│   ├── pie/                  # 饼图
│   ├── gauge/                # 仪表盘
│   ├── radar/                # 雷达图
│   ├── heatmap/              # 热力图
│   └── map/                  # 地图
│
├── device/                   # 工业设备组件
│   ├── pump/                 # 泵
│   ├── valve/                # 阀门
│   ├── motor/                # 电机
│   ├── tank/                 # 储罐
│   ├── pipe/                 # 管道
│   ├── sensor/               # 传感器
│   ├── plc/                  # PLC
│   └── gateway/              # 网关
│
├── structure/                # 结构组件
│   ├── building/             # 建筑
│   ├── floor/                # 楼层
│   ├── room/                 # 房间
│   ├── equipment/            # 设备
│   └── plant/                # 工厂
│
├── media/                    # 媒体组件
│   ├── video/                # 视频
│   ├── rtsp/                 # RTSP视频流
│   ├── flv/                  # FLV视频
│   └── live/                 # 直播
│
├── data/                     # 数据组件
│   ├── table/                # 表格
│   ├── list/                 # 列表
│   ├── card/                 # 卡片
│   ├── statistic/            # 统计数值
│   └── timeline/             # 时间线
│
└── advanced/                 # 高级组件
    ├── iframe/                # 外部页面
    ├── webgl/                # 3D模型
    ├── particle/             # 粒子效果
    ├── waterwave/            # 水波效果
    └── custom/               # 自定义组件
```

### 4.2 组件接口定义

```typescript
interface VisualComponent {
  // 元信息
  type: string;
  name: string;
  version: string;
  category: ComponentCategory;
  icon: string;
  description: string;
  
  // 属性定义
  propsSchema: PropSchema[];
  defaultProps: Record<string, any>;
  
  // 样式定义
  styleSchema: StyleSchema[];
  defaultStyles: Record<string, any>;
  
  // 动画支持
  animationTypes: AnimationType[];
  
  // 事件定义
  events: ComponentEvent[];
  
  // 数据绑定
  dataBindingFields: DataBindingField[];
  
  // 渲染方法
  render(props: RenderProps): React.ReactNode;
  
  // 编辑器渲染
  renderEditor(props: EditorProps): React.ReactNode;
}
```

---

## 5. API 设计

### 5.1 认证相关

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | /api/auth/login | 用户登录 |
| POST | /api/auth/logout | 用户登出 |
| POST | /api/auth/refresh | 刷新Token |
| GET | /api/auth/me | 获取当前用户 |
| POST | /api/auth/sso/login | SSO登录跳转 |

### 5.2 租户管理

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/tenants | 获取租户列表 |
| POST | /api/tenants | 创建租户 |
| GET | /api/tenants/:id | 获取租户详情 |
| PUT | /api/tenants/:id | 更新租户 |
| DELETE | /api/tenants/:id | 删除租户 |

### 5.3 项目管理

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/projects | 获取项目列表 |
| POST | /api/projects | 创建项目 |
| GET | /api/projects/:id | 获取项目详情 |
| PUT | /api/projects/:id | 更新项目 |
| DELETE | /api/projects/:id | 删除项目 |
| POST | /api/projects/:id/duplicate | 复制项目 |

### 5.4 页面管理

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/projects/:projectId/pages | 获取页面列表 |
| POST | /api/projects/:projectId/pages | 创建页面 |
| GET | /api/pages/:id | 获取页面详情 |
| PUT | /api/pages/:id | 更新页面 |
| DELETE | /api/pages/:id | 删除页面 |
| GET | /api/pages/:id/export | 导出页面 |
| POST | /api/pages/import | 导入页面 |

### 5.5 组件管理

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/pages/:pageId/components | 获取组件列表 |
| POST | /api/pages/:pageId/components | 添加组件 |
| PUT | /api/components/:id | 更新组件 |
| DELETE | /api/components/:id | 删除组件 |
| PUT | /api/components/:id/position | 更新位置 |
| PUT | /api/components/:id/style | 更新样式 |
| PUT | /api/components/:id/data | 更新数据 |
| POST | /api/components/:id/copy | 复制组件 |

### 5.6 数据源管理

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/data-sources | 获取数据源列表 |
| POST | /api/data-sources | 创建数据源 |
| GET | /api/data-sources/:id | 获取数据源详情 |
| PUT | /api/data-sources/:id | 更新数据源 |
| DELETE | /api/data-sources/:id | 删除数据源 |
| POST | /api/data-sources/:id/test | 测试连接 |
| POST | /api/data-sources/:id/connect | 建立连接 |
| POST | /api/data-sources/:id/disconnect | 断开连接 |

### 5.7 数据查询

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | /api/data/query | 查询数据 |
| GET | /api/data-sources/:id/data | 获取实时数据 |
| POST | /api/data-sources/:id/subscribe | 订阅数据 |

### 5.8 模板管理

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/templates | 获取模板列表 |
| POST | /api/templates | 创建模板 |
| GET | /api/templates/:id | 获取模板详情 |
| DELETE | /api/templates/:id | 删除模板 |
| POST | /api/templates/:id/apply | 应用模板 |

### 5.9 发布管理

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | /api/pages/:id/preview | 生成预览 |
| POST | /api/pages/:id/publish | 发布页面 |
| GET | /api/releases/:id | 获取发布信息 |
| DELETE | /api/releases/:id | 撤销发布 |

---

## 6. 核心功能实现

### 6.1 拖拽编辑器

```typescript
// 拖拽编辑器核心实现
interface EditorState {
  canvas: {
    width: number;
    height: number;
    background: string;
    grid: boolean;
    snapToGrid: boolean;
    gridSize: number;
  };
  selectedComponents: string[];
  clipboard: Component[];
  history: HistoryState[];
  historyIndex: number;
}

// 拖拽行为
const dragHandlers = {
  onDragStart: (component: Component) => {
    setDraggingComponent(component);
    setShowGuides(true);
  },
  onDrag: (position: Position) => {
    if (snapToGrid) {
      return snapPosition(position, gridSize);
    }
    return position;
  },
  onDragEnd: (component: Component, position: Position) => {
    updateComponentPosition(component.id, position);
    addToHistory();
  }
};

// 自动吸附对齐
const alignmentGuides = {
  horizontal: ['top', 'center', 'bottom'],
  vertical: ['left', 'center', 'right']
};
```

### 6.2 数据采集服务

```typescript
// 数据采集器接口
interface DataCollector {
  connect(config: DataSourceConfig): Promise<void>;
  disconnect(): Promise<void>;
  subscribe(handler: DataHandler): void;
  unsubscribe(): void;
}

// MQTT采集器
class MQTTCollector implements DataCollector {
  private client: MqttClient;
  
  async connect(config: MQTTConfig): Promise<void> {
    this.client = mqtt.connect(config.broker, config.options);
    return new Promise((resolve, reject) => {
      this.client.on('connect', resolve);
      this.client.on('error', reject);
    });
  }
  
  subscribe(handler: DataHandler): void {
    this.client.on('message', (topic, message) => {
      const data = JSON.parse(message.toString());
      handler(data);
    });
  }
}

// Modbus采集器
class ModbusCollector implements DataCollector {
  private client: ModbusTCPClient;
  
  async connect(config: ModbusConfig): Promise<void> {
    this.client = new ModbusTCPClient(config.host, config.port);
  }
  
  async readHoldingRegisters(address: number, count: number): Promise<number[]> {
    return this.client.readHoldingRegisters(address, count);
  }
}
```

### 6.3 组件数据绑定

```typescript
// 数据绑定管理器
class DataBindingManager {
  private bindings: Map<string, DataBinding> = new Map();
  private dataCache: Map<string, any> = new Map();
  private refreshTimers: Map<string, NodeJS.Timeout> = new Map();
  
  // 绑定组件与数据源
  async bindComponent(componentId: string, binding: DataBindingConfig): Promise<void> {
    const dataSource = await this.getDataSource(binding.dataSourceId);
    
    switch (binding.bindingType) {
      case 'realtime':
        this.subscribeRealtime(componentId, dataSource, binding);
        break;
      case 'polling':
        this.startPolling(componentId, dataSource, binding);
        break;
      case 'manual':
        // 手动刷新
        break;
    }
  }
  
  // 数据转换
  transformData(rawData: any, config: TransformConfig): any {
    if (config.fieldMapping) {
      rawData = this.mapFields(rawData, config.fieldMapping);
    }
    if (config.transformScript) {
      return this.executeScript(config.transformScript, rawData);
    }
    return rawData;
  }
}
```

---

## 7. 发布与部署

### 7.1 发布模式

```
┌─────────────────────────────────────────────────────────────┐
│                      发布模式                                │
├─────────────────────────────────────────────────────────────┤
│  1. 链接发布                                                 │
│     - 自动生成唯一URL                                        │
│     - 支持密码保护                                           │
│     - 支持有效期设置                                         │
│                                                              │
│  2. HTML5打包                                               │
│     - 导出独立HTML文件                                        │
│     - 内联所有资源                                           │
│     - 支持离线运行                                           │
│                                                              │
│  3. 嵌入集成                                                 │
│     - iframe嵌入代码                                          │
│     - JavaScript SDK                                         │
│     - React/Vue组件包                                        │
│                                                              │
│  4. 平台部署                                                 │
│     - Docker容器                                             │
│     - Kubernetes                                             │
│     - 私有化部署                                              │
└─────────────────────────────────────────────────────────────┘
```

### 7.2 嵌入集成示例

```html
<!-- iframe嵌入 -->
<iframe 
  src="https://your-domain.com/embed/xxx-xxx" 
  width="100%" 
  height="600" 
  frameborder="0"
></iframe>

<!-- JavaScript SDK -->
<script src="https://your-domain.com/sdk/visualforge.min.js"></script>
<script>
  VisualForge.init({
    container: '#my-container',
    pageId: 'xxx-xxx',
    token: 'your-token',
    onEvent: (event) => {
      console.log('Component clicked:', event);
    }
  });
</script>
```

---

## 8. 安全设计

### 8.1 权限控制

```typescript
// 权限模型
type Permission = 
  | 'project:read' | 'project:write' | 'project:delete'
  | 'page:read' | 'page:write' | 'page:delete' | 'page:publish'
  | 'data_source:read' | 'data_source:write' | 'data_source:delete'
  | 'template:read' | 'template:write' | 'template:delete'
  | 'user:manage' | 'tenant:manage';

// 角色定义
const roles = {
  admin: ['*'],
  editor: [
    'project:read', 'project:write',
    'page:read', 'page:write', 'page:publish',
    'data_source:read', 'data_source:write',
    'template:read', 'template:write'
  ],
  viewer: [
    'project:read',
    'page:read',
    'template:read'
  ]
};
```

### 8.2 数据安全

- 敏感配置加密存储 (AES-256)
- 数据库连接凭证加密
- API请求签名验证
- SQL注入防护
- XSS防护

---

## 9. 开发计划

### Phase 1: 核心编辑器 (4周)
- [ ] 项目/页面/组件CRUD
- [ ] 拖拽编辑器基础功能
- [ ] 基础组件库 (10个)
- [ ] 组件属性编辑面板
- [ ] 画布配置

### Phase 2: 数据接入 (3周)
- [ ] 数据源管理
- [ ] HTTP数据源
- [ ] MQTT数据源
- [ ] MySQL/PostgreSQL数据源
- [ ] 数据绑定与刷新

### Phase 3: 高级功能 (3周)
- [ ] 图表组件库
- [ ] 事件系统
- [ ] 动画效果
- [ ] 模板系统

### Phase 4: 发布与部署 (2周)
- [ ] 预览功能
- [ ] 发布功能
- [ ] iframe嵌入
- [ ] 权限系统

### Phase 5: 工业集成 (进阶)
- [ ] Modbus TCP/RTU
- [ ] OPC UA
- [ ] 视频流接入
- [ ] 下位机指令下发

---

## 10. 验收标准

### 功能验收
- [ ] 可创建/编辑/删除项目、页面、组件
- [ ] 拖拽编辑流畅，响应 < 16ms
- [ ] 支持至少30种组件
- [ ] 数据源连接成功率达99%
- [ ] 页面发布后可在浏览器正常访问

### 性能验收
- [ ] 编辑器加载时间 < 3秒
- [ ] 100个组件渲染帧率 > 30fps
- [ ] 1000个数据点实时更新无延迟

### 安全验收
- [ ] 所有API通过权限验证
- [ ] 敏感数据加密存储
- [ ] 完整的操作日志

---

*文档版本: 1.0*
*创建日期: 2026-03-01*
