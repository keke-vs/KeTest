import React, { useEffect, useState } from 'react';
import { Card, Button, Table, Modal, Form, Input, message, Space, Tag, Popconfirm, Typography, Row, Col, Statistic } from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined, FolderOpenOutlined,
  ProjectOutlined, BugOutlined, BarChartOutlined, CodeOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { projectAPI } from '../api';
import dayjs from 'dayjs';

const { Text } = Typography;

interface Project {
  id: number;
  name: string;
  description: string;
  created_at: string;
  updated_at: string;
}

const ProjectList: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [form] = Form.useForm();
  const navigate = useNavigate();

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const res = await projectAPI.list();
      setProjects(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProjects(); }, []);

  const handleCreate = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const handleEdit = (project: Project) => {
    setEditing(project);
    form.setFieldsValue(project);
    setModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    await projectAPI.delete(id);
    message.success('已删除');
    fetchProjects();
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    if (editing) {
      await projectAPI.update(editing.id, values);
      message.success('更新成功');
    } else {
      await projectAPI.create(values);
      message.success('创建成功');
    }
    setModalOpen(false);
    fetchProjects();
  };

  const columns = [
    {
      title: '项目名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: Project) => (
        <a onClick={() => navigate(`/projects/${record.id}`)}>
          <FolderOpenOutlined style={{ marginRight: 8 }} />
          {name}
        </a>
      ),
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 180,
      render: (v: string) => dayjs(v).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '操作',
      key: 'action',
      width: 160,
      render: (_: unknown, record: Project) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Popconfirm title="确定删除？" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      {/* 欢迎横幅 */}
      <Card
        style={{
          marginBottom: 24,
          background: 'linear-gradient(135deg, #1a1a3e 0%, #2d1b69 100%)',
          borderRadius: 12,
          border: 'none',
        }}
        styles={{ body: { padding: '28px 32px' } }}
      >
        <Row align="middle" justify="space-between">
          <Col>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 16px rgba(99,102,241,0.3)',
                }}
              >
                <span style={{ color: '#fff', fontSize: 20, fontWeight: 700 }}>K</span>
              </div>
              <div>
                <Text style={{ color: '#fff', fontSize: 20, fontWeight: 600, display: 'block' }}>
                  欢迎回来
                </Text>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                  <CodeOutlined style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12 }} />
                  <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 13, fontStyle: 'italic' }}>
                    用代码守护品质
                  </Text>
                </div>
              </div>
            </div>
          </Col>
          <Col>
            <Row gutter={24}>
              <Col>
                <Statistic
                  title={<span style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>项目总数</span>}
                  value={projects.length}
                  prefix={<ProjectOutlined />}
                  valueStyle={{ color: '#fff', fontSize: 24 }}
                />
              </Col>
              <Col>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={handleCreate}
                  size="large"
                  style={{
                    borderRadius: 8,
                    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                    border: 'none',
                    height: 44,
                  }}
                >
                  新建项目
                </Button>
              </Col>
            </Row>
          </Col>
        </Row>
      </Card>

      {/* 项目列表 */}
      <Card
        style={{ borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}
        styles={{ body: { padding: 0 } }}
      >
        <Table
          dataSource={projects}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={false}
          locale={{ emptyText: '暂无项目，点击右上角创建第一个项目' }}
        />
      </Card>

      <Modal
        title={editing ? '编辑项目' : '新建项目'}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="项目名称" rules={[{ required: true, message: '请输入项目名称' }]}>
            <Input placeholder="例如：电商平台测试" />
          </Form.Item>
          <Form.Item name="description" label="项目描述">
            <Input.TextArea rows={3} placeholder="简要描述项目" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ProjectList;
