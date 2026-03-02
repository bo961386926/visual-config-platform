import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Row, Col, Button, Table, Tag, Space, Modal, Form, Input, Select, message, Popconfirm } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { projectApi, templateApi } from '../api/client';

interface Project {
  id: string;
  name: string;
  type: string;
  description?: string;
  canvas_width: number;
  canvas_height: number;
  updated_at: string;
}

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [templates, setTemplates] = useState<any[]>([]);
  const [form] = Form.useForm();

  useEffect(() => {
    loadProjects();
    loadTemplates();
  }, []);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const res = await projectApi.list();
      setProjects(res.data || []);
    } catch (error) {
      console.error('Failed to load projects:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTemplates = async () => {
    try {
      const res = await templateApi.list();
      setTemplates(res.data || []);
    } catch (error) {
      console.error('Failed to load templates:', error);
    }
  };

  const handleCreate = async (values: any) => {
    try {
      await projectApi.create(values);
      message.success('项目创建成功');
      setModalVisible(false);
      form.resetFields();
      loadProjects();
    } catch (error: any) {
      message.error(error.message || '创建失败');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await projectApi.delete(id);
      message.success('删除成功');
      loadProjects();
    } catch (error: any) {
      message.error(error.message || '删除失败');
    }
  };

  const handleEdit = (project: Project) => {
    navigate(`/editor/${project.id}`);
  };

  const typeColors: Record<string, string> = {
    configuration: 'blue',
    dashboard: 'green',
    screen: 'purple',
  };

  const typeNames: Record<string, string> = {
    configuration: '组态图',
    dashboard: '数据看板',
    screen: '数据大屏',
  };

  const columns = [
    {
      title: '项目名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string) => <span style={{ color: '#fff', fontWeight: 500 }}>{text}</span>,
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => (
        <Tag color={typeColors[type]}>{typeNames[type] || type}</Tag>
      ),
    },
    {
      title: '尺寸',
      key: 'size',
      render: (_: any, record: Project) => (
        <span style={{ color: '#888' }}>{record.canvas_width} × {record.canvas_height}</span>
      ),
    },
    {
      title: '更新时间',
      dataIndex: 'updated_at',
      key: 'updated_at',
      render: (date: string) => (
        <span style={{ color: '#888' }}>{new Date(date).toLocaleString('zh-CN')}</span>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Project) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
            style={{ color: '#4a90d9' }}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定删除此项目吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: 24, background: '#0d0d1a', minHeight: '100vh' }}>
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ color: '#fff', margin: 0 }}>项目管理</h1>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalVisible(true)}>
          新建项目
        </Button>
      </div>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={8}>
          <Card style={{ background: '#1a1a2e', borderColor: '#333' }}>
            <div style={{ color: '#888' }}>总项目数</div>
            <div style={{ fontSize: 32, color: '#4a90d9', fontWeight: 'bold' }}>{projects.length}</div>
          </Card>
        </Col>
        <Col span={8}>
          <Card style={{ background: '#1a1a2e', borderColor: '#333' }}>
            <div style={{ color: '#888' }}>组态图</div>
            <div style={{ fontSize: 32, color: '#50c878', fontWeight: 'bold' }}>
              {projects.filter(p => p.type === 'configuration').length}
            </div>
          </Card>
        </Col>
        <Col span={8}>
          <Card style={{ background: '#1a1a2e', borderColor: '#333' }}>
            <div style={{ color: '#888' }}>数据大屏</div>
            <div style={{ fontSize: 32, color: '#ff6b6b', fontWeight: 'bold' }}>
              {projects.filter(p => p.type === 'screen').length}
            </div>
          </Card>
        </Col>
      </Row>

      <Card style={{ background: '#1a1a2e', borderColor: '#333' }}>
        <Table
          columns={columns}
          dataSource={projects}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Modal
        title="新建项目"
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={handleCreate}>
          <Form.Item
            name="name"
            label="项目名称"
            rules={[{ required: true, message: '请输入项目名称' }]}
          >
            <Input placeholder="请输入项目名称" />
          </Form.Item>

          <Form.Item
            name="type"
            label="项目类型"
            rules={[{ required: true, message: '请选择项目类型' }]}
            initialValue="dashboard"
          >
            <Select>
              <Select.Option value="configuration">🔧 组态图</Select.Option>
              <Select.Option value="dashboard">📊 数据看板</Select.Option>
              <Select.Option value="screen">🖥️ 数据大屏</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} placeholder="项目描述（可选）" />
          </Form.Item>

          <Form.Item name="canvas_width" label="画布宽度" initialValue={1920}>
            <Input type="number" />
          </Form.Item>

          <Form.Item name="canvas_height" label="画布高度" initialValue={1080}>
            <Input type="number" />
          </Form.Item>

          <Form.Item>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={() => setModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit">
                创建
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Dashboard;
