import React, { useState } from 'react';
import { dataSourceService } from '../../services/dataSource';
import type { DataSource } from '../../types';

interface DataSourcePanelProps {
  onClose: () => void;
  onBind: (sourceId: string, componentId: string) => void;
}

export const DataSourcePanel: React.FC<DataSourcePanelProps> = ({ onClose, onBind }) => {
  const [sources, setSources] = useState<DataSource[]>(dataSourceService.getAllSources());
  const [showAdd, setShowAdd] = useState(false);
  const [newSource, setNewSource] = useState({
    name: '',
    type: 'http' as DataSource['type'],
    config: {} as Record<string, any>
  });

  const handleAddSource = () => {
    const source = dataSourceService.addSource({
      name: newSource.name,
      type: newSource.type,
      config: newSource.config,
      status: 'disconnected'
    });
    setSources([...sources, source]);
    setShowAdd(false);
    setNewSource({ name: '', type: 'http', config: {} });
  };

  const handleConnect = async (id: string) => {
    await dataSourceService.connect(id);
    setSources(dataSourceService.getAllSources());
  };

  const handleDelete = (id: string) => {
    dataSourceService.deleteSource(id);
    setSources(dataSourceService.getAllSources());
  };

  const typeOptions = [
    { value: 'http', label: '🌐 HTTP API', desc: 'REST API 数据源' },
    { value: 'mqtt', label: '📡 MQTT', desc: '物联网消息队列' },
    { value: 'websocket', label: '🔌 WebSocket', desc: '实时WebSocket' },
    { value: 'mysql', label: '🗄️ MySQL', desc: 'MySQL数据库' },
    { value: 'postgresql', label: '🐘 PostgreSQL', desc: 'PostgreSQL数据库' },
    { value: 'redis', label: '⚡ Redis', desc: 'Redis缓存' },
    { value: 'modbus', label: '🔧 Modbus', desc: '工业Modbus设备' },
  ];

  return (
    <div style={overlayStyle}>
      <div style={panelStyle}>
        <div style={headerStyle}>
          <h3 style={{ color: '#fff', margin: 0 }}>📡 数据源管理</h3>
          <button onClick={onClose} style={closeButtonStyle}>✕</button>
        </div>

        <div style={{ padding: 15 }}>
          {/* 数据源列表 */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ color: '#888', fontSize: 13 }}>已配置的数据源</span>
              <button onClick={() => setShowAdd(true)} style={addButtonStyle}>+ 添加数据源</button>
            </div>

            {sources.length === 0 ? (
              <div style={{ color: '#666', textAlign: 'center', padding: 30 }}>
                暂无数据源，请添加
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {sources.map(source => (
                  <div key={source.id} style={sourceItemStyle}>
                    <div style={{ flex: 1 }}>
                      <div style={{ color: '#fff', fontWeight: 'bold' }}>{source.name}</div>
                      <div style={{ color: '#888', fontSize: 12 }}>
                        {typeOptions.find(t => t.value === source.type)?.label}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{
                        ...statusBadgeStyle,
                        background: source.status === 'connected' ? '#00ff8830' : '#ff444430',
                        color: source.status === 'connected' ? '#00ff88' : '#ff4444'
                      }}>
                        {source.status === 'connected' ? '已连接' : '未连接'}
                      </span>
                      <button onClick={() => handleConnect(source.id)} style={actionButtonStyle}>
                        {source.status === 'connected' ? '断开' : '连接'}
                      </button>
                      <button onClick={() => onBind(source.id, '')} style={actionButtonStyle}>
                        绑定
                      </button>
                      <button onClick={() => handleDelete(source.id)} style={{ ...actionButtonStyle, color: '#ff4444' }}>
                        删除
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 添加数据源表单 */}
          {showAdd && (
            <div style={formStyle}>
              <h4 style={{ color: '#4a90d9', marginBottom: 15 }}>添加新数据源</h4>
              
              <div style={{ marginBottom: 15 }}>
                <label style={labelStyle}>数据源名称</label>
                <input
                  type="text"
                  value={newSource.name}
                  onChange={(e) => setNewSource({ ...newSource, name: e.target.value })}
                  style={inputStyle}
                  placeholder="例如: 传感器数据"
                />
              </div>

              <div style={{ marginBottom: 15 }}>
                <label style={labelStyle}>数据类型</label>
                <select
                  value={newSource.type}
                  onChange={(e) => setNewSource({ ...newSource, type: e.target.value as any })}
                  style={inputStyle}
                >
                  {typeOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label} - {opt.desc}</option>
                  ))}
                </select>
              </div>

              {newSource.type === 'http' && (
                <div style={{ marginBottom: 15 }}>
                  <label style={labelStyle}>API 地址</label>
                  <input
                    type="text"
                    value={newSource.config.baseUrl || ''}
                    onChange={(e) => setNewSource({ 
                      ...newSource, 
                      config: { ...newSource.config, baseUrl: e.target.value } 
                    })}
                    style={inputStyle}
                    placeholder="https://api.example.com"
                  />
                </div>
              )}

              {newSource.type === 'mqtt' && (
                <div style={{ marginBottom: 15 }}>
                  <label style={labelStyle}>Broker 地址</label>
                  <input
                    type="text"
                    value={newSource.config.broker || ''}
                    onChange={(e) => setNewSource({ 
                      ...newSource, 
                      config: { ...newSource.config, broker: e.target.value } 
                    })}
                    style={inputStyle}
                    placeholder="mqtt://localhost:1883"
                  />
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button onClick={() => setShowAdd(false)} style={cancelButtonStyle}>取消</button>
                <button onClick={handleAddSource} style={submitButtonStyle}>添加</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0, left: 0, right: 0, bottom: 0,
  background: 'rgba(0,0,0,0.8)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000
};

const panelStyle: React.CSSProperties = {
  background: '#1a1a2e',
  borderRadius: 12,
  width: 600,
  maxHeight: '80vh',
  overflow: 'auto',
  border: '1px solid #333'
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '15px 20px',
  borderBottom: '1px solid #333'
};

const closeButtonStyle: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  color: '#888',
  fontSize: 18,
  cursor: 'pointer'
};

const addButtonStyle: React.CSSProperties = {
  padding: '6px 12px',
  background: '#4a90d9',
  border: 'none',
  borderRadius: 6,
  color: '#fff',
  fontSize: 12,
  cursor: 'pointer'
};

const sourceItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: 12,
  background: '#252540',
  borderRadius: 8,
  border: '1px solid #333'
};

const statusBadgeStyle: React.CSSProperties = {
  padding: '2px 8px',
  borderRadius: 4,
  fontSize: 11
};

const actionButtonStyle: React.CSSProperties = {
  padding: '4px 8px',
  background: 'transparent',
  border: '1px solid #444',
  borderRadius: 4,
  color: '#888',
  fontSize: 11,
  cursor: 'pointer'
};

const formStyle: React.CSSProperties = {
  padding: 20,
  background: '#252540',
  borderRadius: 8,
  marginTop: 10
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  color: '#888',
  fontSize: 12,
  marginBottom: 5
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 12px',
  background: '#1a1a2e',
  border: '1px solid #444',
  borderRadius: 6,
  color: '#fff',
  fontSize: 13
};

const cancelButtonStyle: React.CSSProperties = {
  padding: '8px 16px',
  background: 'transparent',
  border: '1px solid #444',
  borderRadius: 6,
  color: '#888',
  cursor: 'pointer'
};

const submitButtonStyle: React.CSSProperties = {
  padding: '8px 16px',
  background: '#4a90d9',
  border: 'none',
  borderRadius: 6,
  color: '#fff',
  cursor: 'pointer'
};

export default DataSourcePanel;
