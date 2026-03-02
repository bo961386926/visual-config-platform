import React, { useState } from 'react';
import { useEditorStore } from '../../stores/editorStore';

// 顶部工具栏
export const Toolbar: React.FC = () => {
  const { 
    project, 
    createProject,
    currentPage,
    createPage,
    setCurrentPage,
    showGrid,
    toggleGrid,
    snapToGrid,
    toggleSnapToGrid,
    zoom,
    setZoom,
    undo,
    redo,
    historyIndex,
    history,
    copyComponents,
    pasteComponents,
    clipboard
  } = useEditorStore();
  
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectType, setNewProjectType] = useState<'configuration' | 'dashboard' | 'screen'>('dashboard');
  
  const handleCreateProject = () => {
    if (newProjectName.trim()) {
      createProject(newProjectName, newProjectType);
      setShowNewProject(false);
      setNewProjectName('');
    }
  };
  
  return (
    <div style={{
      height: 50,
      background: '#1a1a2e',
      borderBottom: '1px solid #333',
      display: 'flex',
      alignItems: 'center',
      padding: '0 15px',
      gap: 10
    }}>
      {/* Logo */}
      <div style={{ 
        fontSize: 20, 
        fontWeight: 'bold', 
        color: '#4a90d9',
        marginRight: 20,
        display: 'flex',
        alignItems: 'center',
        gap: 8
      }}>
        <span>🔷</span>
        <span>VisualForge</span>
      </div>
      
      {/* 项目操作 */}
      {!project ? (
        <button
          onClick={() => setShowNewProject(true)}
          style={toolbarButtonStyle}
        >
          + 新建项目
        </button>
      ) : (
        <>
          {/* 项目名称 */}
          <div style={{ 
            padding: '6px 12px', 
            background: '#252540', 
            borderRadius: 6,
            color: '#fff',
            fontSize: 14
          }}>
            📁 {project.name}
          </div>
          
          {/* 页面选择 */}
          <select
            value={currentPage?.id || ''}
            onChange={(e) => setCurrentPage(e.target.value)}
            style={{
              padding: '6px 12px',
              background: '#252540',
              border: '1px solid #333',
              borderRadius: 6,
              color: '#fff',
              fontSize: 14,
              cursor: 'pointer'
            }}
          >
            {project.pages.map(page => (
              <option key={page.id} value={page.id}>📄 {page.name}</option>
            ))}
          </select>
          
          <button
            onClick={() => createPage(`页面 ${project.pages.length + 1}`)}
            style={toolbarButtonStyle}
          >
            + 新页面
          </button>
        </>
      )}
      
      {/* 分隔符 */}
      <div style={{ width: 1, height: 30, background: '#333', margin: '0 10px' }} />
      
      {/* 编辑操作 */}
      <button onClick={undo} disabled={historyIndex <= 0} style={toolbarButtonStyle}>
        ↩️ 撤销
      </button>
      <button onClick={redo} disabled={historyIndex >= history.length - 1} style={toolbarButtonStyle}>
        ↪️ 重做
      </button>
      
      <div style={{ width: 1, height: 30, background: '#333', margin: '0 10px' }} />
      
      {/* 复制粘贴 */}
      <button onClick={copyComponents} style={toolbarButtonStyle}>
        📋 复制
      </button>
      <button 
        onClick={pasteComponents} 
        disabled={clipboard.length === 0}
        style={{...toolbarButtonStyle, opacity: clipboard.length ? 1 : 0.5}}
      >
        📋 粘贴
      </button>
      
      {/* 分隔符 */}
      <div style={{ width: 1, height: 30, background: '#333', margin: '0 10px' }} />
      
      {/* 视图控制 */}
      <button onClick={toggleGrid} style={{
        ...toolbarButtonStyle,
        background: showGrid ? '#4a90d9' : '#252540'
      }}>
        🔲 网格
      </button>
      <button onClick={toggleSnapToGrid} style={{
        ...toolbarButtonStyle,
        background: snapToGrid ? '#4a90d9' : '#252540'
      }}>
        🧲 吸附
      </button>
      
      {/* 缩放 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <button onClick={() => setZoom(zoom - 0.1)} style={toolbarButtonStyle}>−</button>
        <span style={{ color: '#fff', fontSize: 12, width: 50, textAlign: 'center' }}>
          {Math.round(zoom * 100)}%
        </span>
        <button onClick={() => setZoom(zoom + 0.1)} style={toolbarButtonStyle}>+</button>
      </div>
      
      {/* 分隔符 */}
      <div style={{ width: 1, height: 30, background: '#333', margin: '0 10px' }} />
      
      {/* 预览/发布 */}
      <button style={{ ...toolbarButtonStyle, background: '#00aa66' }}>
        👁️ 预览
      </button>
      <button style={{ ...toolbarButtonStyle, background: '#ffaa00' }}>
        🚀 发布
      </button>
      
      {/* 新建项目弹窗 */}
      {showNewProject && (
        <div style={modalOverlayStyle}>
          <div style={modalContentStyle}>
            <h3 style={{ color: '#fff', marginBottom: 20 }}>新建项目</h3>
            
            <div style={{ marginBottom: 15 }}>
              <label style={{ color: '#888', display: 'block', marginBottom: 5 }}>项目名称</label>
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="请输入项目名称"
                style={inputStyle}
                autoFocus
              />
            </div>
            
            <div style={{ marginBottom: 20 }}>
              <label style={{ color: '#888', display: 'block', marginBottom: 5 }}>项目类型</label>
              <select
                value={newProjectType}
                onChange={(e) => setNewProjectType(e.target.value as any)}
                style={inputStyle}
              >
                <option value="configuration">🔧 组态图</option>
                <option value="dashboard">📊 数据看板</option>
                <option value="screen">🖥️ 数据大屏</option>
              </select>
            </div>
            
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                onClick={() => setShowNewProject(false)}
                style={{ ...toolbarButtonStyle, background: '#666' }}
              >
                取消
              </button>
              <button
                onClick={handleCreateProject}
                style={{ ...toolbarButtonStyle, background: '#4a90d9' }}
              >
                创建
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const toolbarButtonStyle: React.CSSProperties = {
  padding: '6px 12px',
  background: '#252540',
  border: '1px solid #333',
  borderRadius: 6,
  color: '#fff',
  fontSize: 13,
  cursor: 'pointer',
  transition: 'all 0.2s'
};

const modalOverlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0,0,0,0.7)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000
};

const modalContentStyle: React.CSSProperties = {
  background: '#1a1a2e',
  padding: 30,
  borderRadius: 12,
  width: 400,
  border: '1px solid #333'
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  background: '#252540',
  border: '1px solid #333',
  borderRadius: 6,
  color: '#fff',
  fontSize: 14
};

export default Toolbar;
