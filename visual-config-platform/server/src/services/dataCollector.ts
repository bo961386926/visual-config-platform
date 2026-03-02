import mqtt from 'mqtt';

interface DataSourceConfig {
  id: string;
  type: 'mqtt' | 'http' | 'websocket' | 'database' | 'mock';
  config: {
    // MQTT
    broker?: string;
    topic?: string;
    qos?: 0 | 1 | 2;
    // HTTP
    url?: string;
    method?: 'GET' | 'POST';
    headers?: Record<string, string>;
    interval?: number;
    // WebSocket
    wsUrl?: string;
    // Database
    connectionString?: string;
    query?: string;
    // Mock
    mockData?: any;
    mockInterval?: number;
  };
}

interface ConnectedSource {
  id: string;
  type: string;
  config: DataSourceConfig['config'];
  client?: mqtt.MqttClient;
  status: 'connected' | 'disconnected' | 'error';
  lastData?: any;
  lastUpdate?: number;
  subscribers: Set<string>;
}

// 存储已连接的数据源
const connectedSources = new Map<string, ConnectedSource>();

// 模拟数据生成器
const mockIntervals = new Map<string, NodeJS.Timeout>();

class DataCollector {
  private eventHandlers: Map<string, (data: any) => void> = new Map();

  // 连接数据源
  async connect(config: DataSourceConfig): Promise<{ success: boolean; error?: string }> {
    const { id, type, config: sourceConfig } = config;

    // 如果已连接，先断开
    if (connectedSources.has(id)) {
      this.disconnect(id);
    }

    try {
      switch (type) {
        case 'mqtt':
          return await this.connectMQTT(id, sourceConfig);
        case 'http':
          return this.connectHTTP(id, sourceConfig);
        case 'websocket':
          return this.connectWebSocket(id, sourceConfig);
        case 'mock':
          return this.connectMock(id, sourceConfig);
        default:
          return { success: false, error: `Unknown data source type: ${type}` };
      }
    } catch (error: any) {
      console.error(`Failed to connect data source ${id}:`, error);
      return { success: false, error: error.message };
    }
  }

  // 断开数据源
  disconnect(dataSourceId: string): void {
    const source = connectedSources.get(dataSourceId);
    if (!source) return;

    // 清理 MQTT
    if (source.client) {
      source.client.end();
    }

    // 清理 Mock 定时器
    const mockInterval = mockIntervals.get(dataSourceId);
    if (mockInterval) {
      clearInterval(mockInterval);
      mockIntervals.delete(dataSourceId);
    }

    connectedSources.delete(dataSourceId);
    console.log(`🔌 Disconnected data source: ${dataSourceId}`);
  }

  // 查询数据
  async query(dataSourceId: string, queryParams?: any): Promise<any> {
    const source = connectedSources.get(dataSourceId);
    
    if (!source) {
      throw new Error('Data source not connected');
    }

    // 返回最新数据或执行查询
    if (source.lastData) {
      if (queryParams?.field) {
        return this.getNestedValue(source.lastData, queryParams.field);
      }
      return source.lastData;
    }

    return null;
  }

  // 订阅数据更新
  subscribe(dataSourceId: string, callback: (data: any) => void): () => void {
    const source = connectedSources.get(dataSourceId);
    if (!source) {
      throw new Error('Data source not connected');
    }

    source.subscribers.add(this.eventHandlers.size.toString());
    const handlerId = `handler_${dataSourceId}_${Date.now()}`;
    this.eventHandlers.set(handlerId, callback);

    // 返回取消订阅函数
    return () => {
      this.eventHandlers.delete(handlerId);
    };
  }

  // 获取数据源状态
  getStatus(dataSourceId: string): { status: string; lastUpdate?: number } {
    const source = connectedSources.get(dataSourceId);
    if (!source) {
      return { status: 'disconnected' };
    }
    return {
      status: source.status,
      lastUpdate: source.lastUpdate
    };
  }

  // 获取所有已连接的数据源
  getConnectedSources(): string[] {
    return Array.from(connectedSources.keys());
  }

  // 私有方法
  private async connectMQTT(id: string, config: DataSourceConfig['config']): Promise<{ success: boolean; error?: string }> {
    return new Promise((resolve) => {
      if (!config.broker || !config.topic) {
        resolve({ success: false, error: 'MQTT broker and topic are required' });
        return;
      }

      const client = mqtt.connect(config.broker, {
        qos: config.qos || 1,
        clientId: `visualforge_${id}_${Date.now()}`
      });

      client.on('connect', () => {
        console.log(`📡 MQTT connected: ${id}`);
        
        client.subscribe(config.topic!, { qos: config.qos || 1 }, (err) => {
          if (err) {
            resolve({ success: false, error: err.message });
            return;
          }

          connectedSources.set(id, {
            id,
            type: 'mqtt',
            config,
            client,
            status: 'connected',
            subscribers: new Set()
          });

          resolve({ success: true });
        });
      });

      client.on('message', (topic, message) => {
        try {
          const data = JSON.parse(message.toString());
          this.handleDataUpdate(id, data);
        } catch {
          this.handleDataUpdate(id, message.toString());
        }
      });

      client.on('error', (err) => {
        console.error(`MQTT error for ${id}:`, err);
        const source = connectedSources.get(id);
        if (source) {
          source.status = 'error';
        }
      });

      client.on('close', () => {
        const source = connectedSources.get(id);
        if (source) {
          source.status = 'disconnected';
        }
      });
    });
  }

  private connectHTTP(id: string, config: DataSourceConfig['config']): { success: boolean; error?: string } {
    if (!config.url) {
      return { success: false, error: 'HTTP URL is required' };
    }

    connectedSources.set(id, {
      id,
      type: 'http',
      config,
      status: 'connected',
      subscribers: new Set()
    });

    // 启动轮询
    const interval = config.interval || 5000;
    this.pollHTTP(id, config, interval);

    return { success: true };
  }

  private async pollHTTP(id: string, config: DataSourceConfig['config'], interval: number): Promise<void> {
    const poll = async () => {
      try {
        const response = await fetch(config.url!, {
          method: config.method || 'GET',
          headers: config.headers
        });
        
        const data = await response.json();
        this.handleDataUpdate(id, data);
      } catch (error: any) {
        console.error(`HTTP polling error for ${id}:`, error);
      }
    };

    poll();
    setInterval(poll, interval);
  }

  private connectWebSocket(id: string, config: DataSourceConfig['config']): { success: boolean; error?: string } {
    if (!config.wsUrl) {
      return { success: false, error: 'WebSocket URL is required' };
    }

    const ws = new WebSocket(config.wsUrl);

    ws.onopen = () => {
      console.log(`🔌 WebSocket connected: ${id}`);
      
      connectedSources.set(id, {
        id,
        type: 'websocket',
        config,
        status: 'connected',
        subscribers: new Set()
      });
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this.handleDataUpdate(id, data);
      } catch {
        this.handleDataUpdate(id, event.data);
      }
    };

    ws.onerror = (error) => {
      console.error(`WebSocket error for ${id}:`, error);
      const source = connectedSources.get(id);
      if (source) {
        source.status = 'error';
      }
    };

    ws.onclose = () => {
      const source = connectedSources.get(id);
      if (source) {
        source.status = 'disconnected';
      }
    };

    return { success: true };
  }

  private connectMock(id: string, config: DataSourceConfig['config']): { success: boolean; error?: string } {
    connectedSources.set(id, {
      id,
      type: 'mock',
      config,
      status: 'connected',
      subscribers: new Set()
    });

    // 生成随机数据
    const interval = config.mockInterval || 3000;
    const mockTimer = setInterval(() => {
      const data = this.generateMockData(config.mockData);
      this.handleDataUpdate(id, data);
    }, interval);

    mockIntervals.set(id, mockTimer);

    return { success: true };
  }

  private handleDataUpdate(dataSourceId: string, data: any): void {
    const source = connectedSources.get(dataSourceId);
    if (!source) return;

    source.lastData = data;
    source.lastUpdate = Date.now();

    // 通知所有订阅者
    this.eventHandlers.forEach((handler, key) => {
      if (key.startsWith(`handler_${dataSourceId}`)) {
        handler(data);
      }
    });
  }

  private generateMockData(schema?: any): any {
    if (!schema) {
      // 默认生成一些随机数据
      return {
        temperature: Math.random() * 100,
        humidity: Math.random() * 100,
        pressure: Math.random() * 1000,
        timestamp: Date.now()
      };
    }

    // 根据 schema 生成
    const result: any = {};
    for (const [key, value] of Object.entries(schema)) {
      if (typeof value === 'object' && value !== null && value.type) {
        switch (value.type) {
          case 'number':
            result[key] = Math.random() * (value.max - value.min) + value.min;
            break;
          case 'integer':
            result[key] = Math.floor(Math.random() * (value.max - value.min + 1)) + value.min;
            break;
          case 'boolean':
            result[key] = Math.random() > 0.5;
            break;
          case 'choice':
            result[key] = value.options[Math.floor(Math.random() * value.options.length)];
            break;
          default:
            result[key] = value.default;
        }
      } else {
        result[key] = value;
      }
    }

    return result;
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  // 启动数据采集器
  start(): void {
    console.log('📊 Data collector started');
  }

  // 停止数据采集器
  stop(): void {
    // 断开所有连接
    connectedSources.forEach((_, id) => this.disconnect(id));
    console.log('📊 Data collector stopped');
  }
}

export const dataCollector = new DataCollector();
