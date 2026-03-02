import React, { useState } from 'react';
import { useEditorStore, componentLibrary } from '../../stores/editorStore';
import type { ComponentLibraryItem, VisualComponent } from '../../types';
import { v4 as uuidv4 } from 'uuid';

// 组件分类
const categories = [
  { key: 'basic', name: '基础组件', icon: '📦' },
  { key: 'chart', name: '图表组件', icon: '📊' },
  { key: 'device', name: '设备组件', icon: '🔧' },
  { key: 'data', name: '数据组件', icon: '📋' },
  { key: 'advanced', name: '高级组件', icon: '🚀' },
];

// 组件库面板
export const ComponentPanel: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState('basic');
  const { addComponent } = useEditorStore();
  
  const filteredComponents = componentLibrary.filter(
    c => c.category === activeCategory
  );
  
  const handleDragStart = (e: React.DragEvent, component: ComponentLibraryItem) => {
    e.dataTransfer.setData('component', JSON.stringify(component));
    e.dataTransfer.effectAllowed = 'copy';
  };
  
  const handleAddComponent = (component: ComponentLibraryItem) => {
    addComponent({
      name: component.name,
      type: component.type,
      category: component.category,
      transform: {
        x: 100,
        y: 100,
        width: component.defaultSize.width,
        height: component.defaultSize.height,
        rotation: 0,
        zIndex: 0
      },
      props: component.defaultProps,
      style: { backgroundColor: '#4a90d9' }
    });
  };
  
  return (
    <div style={{ 
      width: 220, 
      background: '#1a1a2e', 
      borderRight: '1px solid #333',
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* 分类标签 */}
      <div style={{ 
        display: 'flex', 
        flexWrap: 'wrap',
        padding: '8px',
        borderBottom: '1px solid #333',
        gap: 4
      }}>
        {categories.map(cat => (
          <button
            key={cat.key}
            onClick={() => setActiveCategory(cat.key)}
            style={{
              padding: '4px 8px',
              fontSize: 12,
              background: activeCategory === cat.key ? '#4a90d9' : 'transparent',
              color: activeCategory === cat.key ? '#fff' : '#888',
              border: 'none',
              borderRadius: 4,
              cursor: 'pointer',
              flex: '1 1 auto',
              minWidth: 60
            }}
          >
            {cat.icon} {cat.name}
          </button>
        ))}
      </div>
      
      {/* 组件列表 */}
      <div style={{ 
        flex: 1, 
        overflow: 'auto', 
        padding: 10,
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 8,
        alignContent: 'start'
      }}>
        {filteredComponents.map(comp => (
          <div
            key={comp.type}
            draggable
            onDragStart={(e) => handleDragStart(e, comp)}
            onClick={() => handleAddComponent(comp)}
            style={{
              background: '#252540',
              borderRadius: 8,
              padding: 10,
              cursor: 'grab',
              textAlign: 'center',
              border: '1px solid #333',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = '#4a90d9';
              e.currentTarget.style.transform = 'scale(1.02)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = '#333';
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            <div style={{ fontSize: 24, marginBottom: 4 }}>{comp.icon}</div>
            <div style={{ fontSize: 12, color: '#ccc' }}>{comp.name}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

// 属性编辑器
export const PropertyPanel: React.FC = () => {
  const { currentPage, selectedComponentIds, updateComponent, deleteComponent } = useEditorStore();
  
  const selectedComponent = currentPage?.components.find(
    c => selectedComponentIds.includes(c.id)
  );
  
  if (!selectedComponent) {
    return (
      <div style={{ 
        width: 280, 
        background: '#1a1a2e', 
        borderLeft: '1px solid #333',
        padding: 20,
        color: '#888',
        textAlign: 'center'
      }}>
        选择一个组件以编辑属性
      </div>
    );
  }
  
  const handleChange = (key: string, value: any) => {
    if (key.startsWith('transform.')) {
      const field = key.split('.')[1];
      updateComponent(selectedComponent.id, {
        transform: { ...selectedComponent.transform, [field]: value }
      });
    } else if (key.startsWith('style.')) {
      const field = key.split('.')[1];
      updateComponent(selectedComponent.id, {
        style: { ...selectedComponent.style, [field]: value }
      });
    } else if (key.startsWith('props.')) {
      const field = key.split('.')[1];
      updateComponent(selectedComponent.id, {
        props: { ...selectedComponent.props, [field]: value }
      });
    } else {
      updateComponent(selectedComponent.id, { [key]: value });
    }
  };
  
  return (
    <div style={{ 
      width: 280, 
      background: '#1a1a2e', 
      borderLeft: '1px solid #333',
      overflow: 'auto'
    }}>
      {/* 组件信息 */}
      <div style={{ padding: 15, borderBottom: '1px solid #333' }}>
        <div style={{ color: '#fff', fontSize: 16, fontWeight: 'bold', marginBottom: 10 }}>
          {selectedComponent.name}
        </div>
        <div style={{ color: '#888', fontSize: 12 }}>
          类型: {selectedComponent.type} | ID: {selectedComponent.id.slice(0, 8)}
        </div>
      </div>
      
      {/* 位置和尺寸 */}
      <div style={{ padding: 15, borderBottom: '1px solid #333' }}>
        <div style={{ color: '#4a90d9', fontSize: 13, marginBottom: 10, fontWeight: 'bold' }}>
          位置与尺寸
        </div>
        
        <PropertyRow label="X" value={selectedComponent.transform.x} 
          onChange={(v) => handleChange('transform.x', Number(v))} />
        <PropertyRow label="Y" value={selectedComponent.transform.y} 
          onChange={(v) => handleChange('transform.y', Number(v))} />
        <PropertyRow label="宽度" value={selectedComponent.transform.width} 
          onChange={(v) => handleChange('transform.width', Number(v))} />
        <PropertyRow label="高度" value={selectedComponent.transform.height} 
          onChange={(v) => handleChange('transform.height', Number(v))} />
        <PropertyRow label="旋转" value={selectedComponent.transform.rotation} 
          onChange={(v) => handleChange('transform.rotation', Number(v))} />
        <PropertyRow label="层级" value={selectedComponent.transform.zIndex} 
          onChange={(v) => handleChange('transform.zIndex', Number(v))} />
      </div>
      
      {/* 样式 */}
      <div style={{ padding: 15, borderBottom: '1px solid #333' }}>
        <div style={{ color: '#4a90d9', fontSize: 13, marginBottom: 10, fontWeight: 'bold' }}>
          样式
        </div>
        
        <PropertyColorRow 
          label="背景色" 
          value={selectedComponent.style.backgroundColor || '#4a90d9'}
          onChange={(v) => handleChange('style.backgroundColor', v)} 
        />
        <PropertyRow label="透明度" value={selectedComponent.style.opacity || 1} 
          onChange={(v) => handleChange('style.opacity', Number(v))} />
        <PropertyRow label="圆角" value={selectedComponent.style.borderRadius || 0} 
          onChange={(v) => handleChange('style.borderRadius', Number(v))} />
      </div>
      
      {/* 特有属性 */}
      {selectedComponent.type === 'text' && (
        <div style={{ padding: 15, borderBottom: '1px solid #333' }}>
          <div style={{ color: '#4a90d9', fontSize: 13, marginBottom: 10, fontWeight: 'bold' }}>
            文本属性
          </div>
          <PropertyRow label="文本内容" value={selectedComponent.props.text || ''} 
            onChange={(v) => handleChange('props.text', v)} />
          <PropertyRow label="字号" value={selectedComponent.props.fontSize || 16} 
            onChange={(v) => handleChange('props.fontSize', Number(v))} />
        </div>
      )}
      
      {selectedComponent.type === 'statistic' && (
        <div style={{ padding: 15, borderBottom: '1px solid #333' }}>
          <div style={{ color: '#4a90d9', fontSize: 13, marginBottom: 10, fontWeight: 'bold' }}>
            统计属性
          </div>
          <PropertyRow label="标题" value={selectedComponent.props.title || ''} 
            onChange={(v) => handleChange('props.title', v)} />
          <PropertyRow label="数值" value={selectedComponent.props.value || 0} 
            onChange={(v) => handleChange('props.value', Number(v))} />
          <PropertyRow label="单位" value={selectedComponent.props.unit || ''} 
            onChange={(v) => handleChange('props.unit', v)} />
        </div>
      )}
      
      {selectedComponent.type === 'tank' && (
        <div style={{ padding: 15, borderBottom: '1px solid #333' }}>
          <div style={{ color: '#4a90d9', fontSize: 13, marginBottom: 10, fontWeight: 'bold' }}>
            储罐属性
          </div>
          <PropertyRow label="液位 %" value={selectedComponent.props.level || 80} 
            onChange={(v) => handleChange('props.level', Number(v))} />
        </div>
      )}
      
      {selectedComponent.type === 'gauge' && (
        <div style={{ padding: 15, borderBottom: '1px solid #333' }}>
          <div style={{ color: '#4a90d9', fontSize: 13, marginBottom: 10, fontWeight: 'bold' }}>
            仪表属性
          </div>
          <PropertyRow label="当前值" value={selectedComponent.props.value || 50} 
            onChange={(v) => handleChange('props.value', Number(v))} />
          <PropertyRow label="最小值" value={selectedComponent.props.min || 0} 
            onChange={(v) => handleChange('props.min', Number(v))} />
          <PropertyRow label="最大值" value={selectedComponent.props.max || 100} 
            onChange={(v) => handleChange('props.max', Number(v))} />
          <PropertyRow label="单位" value={selectedComponent.props.unit || ''} 
            onChange={(v) => handleChange('props.unit', v)} />
        </div>
      )}
      
      {/* 数据绑定 */}
      <div style={{ padding: 15, borderBottom: '1px solid #333' }}>
        <div style={{ color: '#4a90d9', fontSize: 13, marginBottom: 10, fontWeight: 'bold' }}>
          数据绑定
        </div>
        <div style={{ color: '#666', fontSize: 12, textAlign: 'center', padding: 20 }}>
          点击配置数据源 →
        </div>
      </div>
      
      {/* 操作按钮 */}
      <div style={{ padding: 15 }}>
        <button
          onClick={() => deleteComponent(selectedComponent.id)}
          style={{
            width: '100%',
            padding: '10px',
            background: '#ff4444',
            color: '#fff',
            border: 'none',
            borderRadius: 6,
            cursor: 'pointer',
            fontSize: 14
          }}
        >
          🗑️ 删除组件
        </button>
      </div>
    </div>
  );
};

// 属性行组件
const PropertyRow: React.FC<{ label: string; value: string | number; onChange: (value: string) => void }> = ({
  label,
  value,
  onChange
}) => (
  <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
    <label style={{ width: 60, fontSize: 12, color: '#888' }}>{label}</label>
    <input
      type={typeof value === 'number' ? 'number' : 'text'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{
        flex: 1,
        padding: '6px 8px',
        background: '#252540',
        border: '1px solid #333',
        borderRadius: 4,
        color: '#fff',
        fontSize: 12
      }}
    />
  </div>
);

// 颜色选择行
const PropertyColorRow: React.FC<{ label: string; value: string; onChange: (value: string) => void }> = ({
  label,
  value,
  onChange
}) => (
  <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
    <label style={{ width: 60, fontSize: 12, color: '#888' }}>{label}</label>
    <input
      type="color"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{
        width: 40,
        height: 28,
        border: 'none',
        borderRadius: 4,
        cursor: 'pointer',
        background: 'transparent'
      }}
    />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{
        flex: 1,
        marginLeft: 8,
        padding: '6px 8px',
        background: '#252540',
        border: '1px solid #333',
        borderRadius: 4,
        color: '#fff',
        fontSize: 12
      }}
    />
  </div>
);

export default ComponentPanel;
