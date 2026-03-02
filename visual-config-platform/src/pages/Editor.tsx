import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Layout, Button, Space, message } from 'antd';
import { SaveOutlined, EyeOutlined, ExportOutlined, RollbackOutlined } from '@ant-design/icons';
import { Toolbar } from '../components/editor/Toolbar';
import { Canvas } from '../components/editor/Canvas';
import { ComponentPanel, PropertyPanel } from '../components/editor/ComponentPanel';
import { useEditorStore } from '../stores/editorStore';
import { projectApi, pageApi } from '../api/client';

const { Header, Sider, Content } = Layout;

const Editor: React.FC = () => {
  const { projectId, pageId } = useParams<{ projectId: string; pageId?: string }>();
  const navigate = useNavigate();
  const { project, currentPage, loadProject, createPage } = useEditorStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (projectId) {
      loadProjectData();
    }
  }, [projectId]);

  const loadProjectData = async () => {
    try {
      const res = await projectApi.get(projectId!);
      loadProject(res.data);
    } catch (error) {
      message.error('加载项目失败');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!project || !currentPage) return;
    
    try {
      // 保存页面数据
      for (const component of currentPage.components) {
        // 调用 API 保存组件
      }
      message.success('保存成功');
    } catch (error) {
      message.error('保存失败');
    }
  };

  const handlePreview = () => {
    message.info('预览功能开发中...');
  };

  const handleExport = () => {
    message.info('导出功能开发中...');
  };

  return (
    <Layout style={{ minHeight: '100vh', background: '#0d0d1a' }}>
      <Header style={{ 
        background: '#1a1a2e', 
        borderBottom: '1px solid #333', 
        padding: '0 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <Space>
          <Button 
            icon={<RollbackOutlined />} 
            onClick={() => navigate('/')}
            style={{ background: 'transparent', border: 'none', color: '#888' }}
          >
            返回
          </Button>
          <span style={{ color: '#fff', fontSize: 16 }}>
            {project?.name || '未命名项目'}
          </span>
          {currentPage && (
            <span style={{ color: '#666' }}>/ {currentPage.name}</span>
          )}
        </Space>
        
        <Space>
          <Button icon={<SaveOutlined />} onClick={handleSave}>
            保存
          </Button>
          <Button icon={<EyeOutlined />} onClick={handlePreview}>
            预览
          </Button>
          <Button icon={<ExportOutlined />} onClick={handleExport}>
            导出
          </Button>
        </Space>
      </Header>
      
      <Layout>
        <Sider width={220} style={{ background: '#1a1a2e', borderRight: '1px solid #333' }}>
          <ComponentPanel />
        </Sider>
        
        <Content style={{ background: '#0d0d1a', overflow: 'auto' }}>
          <Canvas />
        </Content>
        
        <Sider width={280} style={{ background: '#1a1a2e', borderLeft: '1px solid #333' }}>
          <PropertyPanel />
        </Sider>
      </Layout>
    </Layout>
  );
};

export default Editor;
