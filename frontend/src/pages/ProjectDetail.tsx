import React, { useEffect, useState } from 'react';
import {
  Card, Table, Button, Modal, Form, Input, message, Space, Tag,
  Popconfirm, Drawer, Typography, Spin, Alert, Upload, Tabs,
  Row, Col, Statistic,
} from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined,
  EyeOutlined, ProjectOutlined,
  DownloadOutlined, UploadOutlined, RobotOutlined,
  StarOutlined, FileTextOutlined, BarChartOutlined,
} from '@ant-design/icons';
import { useParams } from 'react-router-dom';
import { projectAPI, testCaseAPI, testRunAPI, aiAPI, reportAPI } from '../api';
import dayjs from 'dayjs';

const { TextArea } = Input;
const { Text, Title } = Typography;

interface TestCase {
  id: number; project_id: number; title: string; description: string;
  steps: string; expected_result: string; status: string;
  script_content?: string; created_at: string;
}

interface TestRun {
  id: number; project_id: number; status: string; total: number;
  passed: number; failed: number; errors: number;
  summary?: string; details?: any[]; created_at: string;
  started_at?: string; finished_at?: string;
}

const statusColor: Record<string, string> = {
  draft: 'default', active: 'green', archived: 'orange',
  pending: 'default', running: 'processing', passed: 'green',
  failed: 'red', error: 'red',
};

const statusText: Record<string, string> = {
  pending: '待执行', running: '执行中', passed: '通过',
  failed: '失败', error: '错误', draft: '草稿', active: '启用', archived: '归档',
};

const ProjectDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const projectId = Number(id);
  const [project, setProject] = useState<any>(null);
  const [cases, setCases] = useState<TestCase[]>([]);
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [loading, setLoading] = useState(false);

  // Run detail drawer state
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [selectedRun, setSelectedRun] = useState<TestRun | null>(null);

  // Import modal state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCases, setTotalCases] = useState(0);
  const pageSize = 20;

  // AI Review state
  const [reviewDrawerOpen, setReviewDrawerOpen] = useState(false);
  const [reviewResult, setReviewResult] = useState<any>(null);
  const [reviewLoading, setReviewLoading] = useState(false);

  // AI Summary state
  const [summaryDrawerOpen, setSummaryDrawerOpen] = useState(false);
  const [summaryResult, setSummaryResult] = useState<any>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  // Elapsed time + dims for AI review
  const [reviewStartTime, setReviewStartTime] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [reviewDimOpen, setReviewDimOpen] = useState(false);

  // Iteration state
  const [hasIteration, setHasIteration] = useState(false);
  const [savingIteration, setSavingIteration] = useState(false);

  // Report state
  const [guideOpen, setGuideOpen] = useState(false);
  const [reports, setReports] = useState<any[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportUploadOpen, setReportUploadOpen] = useState(false);
  const [reportUploadFile, setReportUploadFile] = useState<File | null>(null);
  const [reportUploading, setReportUploading] = useState(false);
  const [reportDetailDrawerOpen, setReportDetailDrawerOpen] = useState(false);
  const [selectedReport, setSelectedReport] = useState<any>(null);
  const [reportDetailLoading, setReportDetailLoading] = useState(false);

  // Case modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TestCase | null>(null);
  const [form] = Form.useForm();

  const fetchData = async (page = currentPage) => {
    setLoading(true);
    try {
      const [pRes, cRes, rRes] = await Promise.all([
        projectAPI.get(projectId),
        testCaseAPI.list(projectId, page, pageSize),
        testRunAPI.list(projectId),
      ]);
      setProject(pRes.data);
      setCases(cRes.data.items || []);
      setTotalCases(cRes.data.total || 0);
      setRuns(rRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(1); }, [projectId]);

  // Elapsed timer for AI review
  useEffect(() => {
    if (reviewLoading) {
      setReviewStartTime(Date.now());
      setElapsed(0);
      const interval = setInterval(() => {
        setElapsed((prev) => prev + 1);
      }, 1000);
      return () => clearInterval(interval);
    } else {
      setReviewStartTime(null);
      setElapsed(0);
    }
  }, [reviewLoading]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    fetchData(page);
  };

  // ── Case CRUD ──

  const handleCreateCase = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const handleEditCase = (tc: TestCase) => {
    setEditing(tc);
    form.setFieldsValue(tc);
    setModalOpen(true);
  };

  const handleDeleteCase = async (caseId: number) => {
    await testCaseAPI.delete(caseId);
    message.success('已删除');
    fetchData();
  };

  const handleSubmitCase = async () => {
    const values = await form.validateFields();
    if (editing) {
      await testCaseAPI.update(editing.id, values);
      message.success('更新成功');
    } else {
      await testCaseAPI.create({ ...values, project_id: projectId });
      message.success('创建成功');
    }
    setModalOpen(false);
    fetchData();
  };

  // ── Import / Export ──

  const handleExport = async () => {
    try {
      const res = await testCaseAPI.exportExcel(projectId);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `project_${projectId}_test_cases.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      message.success('导出成功');
    } catch (e: any) {
      const msg = e.response?.data?.detail || '导出失败';
      message.error(msg);
    }
  };

  const handleImportFile = async () => {
    if (!importFile) {
      message.warning('请选择文件');
      return;
    }
    setImporting(true);
    try {
      const res = await testCaseAPI.importExcel(projectId, importFile);
      message.success(res.data.message || `成功导入 ${res.data.imported} 个测试用例`);
      setImportModalOpen(false);
      setImportFile(null);
      fetchData();
    } catch (e: any) {
      const msg = e.response?.data?.detail || '导入失败';
      message.error(msg);
    } finally {
      setImporting(false);
    }
  };

  // ── Run Detail ──

  const openRunDetail = (run: TestRun) => {
    setSelectedRun(run);
    setDetailDrawerOpen(true);
  };

  // ── AI Review ──

  const handleReviewProject = async () => {
    setReviewLoading(true);
    setReviewDrawerOpen(true);
    setReviewResult(null);
    try {
      const res = await aiAPI.reviewProject(projectId);
      setReviewResult(res.data);
    } catch (e: any) {
      const msg = e.response?.data?.detail || '评审失败';
      message.error(msg);
      setReviewDrawerOpen(false);
    } finally {
      setReviewLoading(false);
    }
  };

  // ── AI Summary ──

  const handleSummarize = async () => {
    setSummaryLoading(true);
    setSummaryDrawerOpen(true);
    setSummaryResult(null);
    try {
      const res = await aiAPI.summarize(projectId);
      setSummaryResult(res.data);
    } catch (e: any) {
      const msg = e.response?.data?.detail || '总结失败';
      message.error(msg);
      setSummaryDrawerOpen(false);
    } finally {
      setSummaryLoading(false);
    }
  };

  // ── Iteration ──

  useEffect(() => {
    aiAPI.getIteration(projectId).then((res) => {
      setHasIteration(res.data?.has_iteration || false);
    }).catch(() => {});
  }, [projectId]);

  const handleSaveIteration = async () => {
    if (!summaryResult) return;
    setSavingIteration(true);
    try {
      const opt = summaryResult.ai_generation_optimization || {};
      await aiAPI.saveIteration(projectId, {
        prompt_adjustments: opt.prompt_adjustments || [],
        review_criteria_adjustments: opt.review_criteria_adjustments || [],
        lessons_learned: summaryResult.lessons_learned || [],
        action_items: summaryResult.action_items || [],
      });
      setHasIteration(true);
      message.success('已保存到迭代记录，后续 AI 评审将自动参考这些改进要点');
    } catch (e: any) {
      const msg = e.response?.data?.detail || '保存失败';
      message.error(msg);
    } finally {
      setSavingIteration(false);
    }
  };

  // ── Reports ──

  const fetchReports = async () => {
    setReportsLoading(true);
    try {
      const res = await reportAPI.list(projectId);
      setReports(res.data);
    } catch { /* ignore */ }
    finally { setReportsLoading(false); }
  };

  useEffect(() => { fetchReports(); }, [projectId]);

  const handleOpenReportDetail = async (reportId: number) => {
    setReportDetailLoading(true);
    setReportDetailDrawerOpen(true);
    setSelectedReport(null);
    try {
      const res = await reportAPI.get(reportId);
      setSelectedReport(res.data);
    } catch (e: any) {
      message.error(e.response?.data?.detail || '获取报告失败');
      setReportDetailDrawerOpen(false);
    } finally {
      setReportDetailLoading(false);
    }
  };

  const handleUploadReport = async () => {
    if (!reportUploadFile) { message.warning('请选择文件'); return; }
    setReportUploading(true);
    try {
      const res = await reportAPI.upload(projectId, reportUploadFile);
      message.success(res.data.message || '报告导入成功');
      setReportUploadOpen(false);
      setReportUploadFile(null);
      fetchReports();
    } catch (e: any) {
      message.error(e.response?.data?.detail || '上传失败');
    } finally {
      setReportUploading(false);
    }
  };

  const handleDeleteReport = async (reportId: number) => {
    try {
      await reportAPI.delete(reportId);
      message.success('报告已删除');
      fetchReports();
    } catch (e: any) {
      message.error(e.response?.data?.detail || '删除失败');
    }
  };

  // ── Columns ──

  const caseColumns = [
    {
      title: '#', key: 'index', width: 50, fixed: true,
      render: (_: unknown, __: unknown, idx: number) => (
        <span style={{ color: '#8b8fa3', fontFamily: 'monospace', fontSize: 12 }}>
          {(currentPage - 1) * pageSize + idx + 1}
        </span>
      ),
    },
    { title: '标题', dataIndex: 'title', key: 'title' },
    {
      title: '状态', dataIndex: 'status', key: 'status', width: 80,
      render: (s: string) => <Tag color={statusColor[s]}>{statusText[s] || s}</Tag>,
    },
    {
      title: '创建时间', dataIndex: 'created_at', key: 'created_at', width: 160,
      render: (v: string) => dayjs(v).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '操作', key: 'action', width: 140,
      render: (_: unknown, record: TestCase) => (
        <Space size={4}>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEditCase(record)}
            style={{ color: '#6366f1', fontWeight: 500, fontSize: 13 }}
          >
            编辑
          </Button>
          <Popconfirm title="确定删除？" onConfirm={() => handleDeleteCase(record.id)}>
            <Button
              type="link"
              size="small"
              danger
              icon={<DeleteOutlined />}
              style={{ fontWeight: 500, fontSize: 13 }}
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const runColumns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 60 },
    {
      title: '状态', dataIndex: 'status', key: 'status', width: 80,
      render: (s: string) => <Tag color={statusColor[s]}>{statusText[s] || s}</Tag>,
    },
    { title: '总数', dataIndex: 'total', key: 'total', width: 60 },
    { title: '通过', dataIndex: 'passed', key: 'passed', width: 60,
      render: (v: number) => <span style={{ color: '#52c41a' }}>{v}</span>,
    },
    { title: '失败', dataIndex: 'failed', key: 'failed', width: 60,
      render: (v: number) => <span style={{ color: v > 0 ? '#ff4d4f' : undefined }}>{v}</span>,
    },
    { title: '错误', dataIndex: 'errors', key: 'errors', width: 60,
      render: (v: number) => <span style={{ color: v > 0 ? '#faad14' : undefined }}>{v}</span>,
    },
    {
      title: '时间', dataIndex: 'created_at', key: 'created_at', width: 160,
      render: (v: string) => dayjs(v).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '操作', key: 'action', width: 90,
      render: (_: unknown, record: TestRun) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => openRunDetail(record)}
          style={{ color: '#6366f1', fontWeight: 500, fontSize: 13 }}
        >
          详情
        </Button>
      ),
    },
  ];

  if (!project) return <Spin style={{ display: 'block', marginTop: 120 }} />;

  const lastRun = runs[0];

  return (
    <>
      {/* Project Info - 渐变横幅 */}
      <Card
        style={{
          borderRadius: 12,
          border: 'none',
          background: 'linear-gradient(135deg, #1a1a3e 0%, #2d1b69 100%)',
        }}
        styles={{ body: { padding: '24px 32px' } }}
      >
        <Row align="middle" justify="space-between">
          <Col>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 16px rgba(99,102,241,0.3)',
                }}
              >
                <ProjectOutlined style={{ color: '#fff', fontSize: 20 }} />
              </div>
              <div>
                <Text style={{ color: '#fff', fontSize: 18, fontWeight: 600, display: 'block' }}>
                  {project.name}
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 13 }}>
                  {project.description || '暂无描述'} · 创建于 {dayjs(project.created_at).format('YYYY-MM-DD')}
                </Text>
              </div>
            </div>
          </Col>
          <Col>
            <Space size="middle">
              {lastRun && (
                <>
                  <Statistic
                    title={<span style={{ color: 'rgba(255,255,255,0.45)', fontSize: 11 }}>通过率</span>}
                    value={lastRun.total > 0 ? Math.round((lastRun.passed / lastRun.total) * 100) : 0}
                    suffix="%"
                    valueStyle={{ color: lastRun.failed > 0 ? '#ff4d4f' : '#52c41a', fontSize: 20 }}
                  />
                  <div style={{ width: 1, height: 32, background: 'rgba(255,255,255,0.1)' }} />
                </>
              )}
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Main content with tabs */}
      <Card style={{ marginTop: 16, borderRadius: 10 }} styles={{ body: { padding: 0 } }}>
        {/* Usage Guide - Expanded content above tabs */}
        {guideOpen && (
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #f0f0f0' }}>
            <Card size="small" style={{ borderRadius: 8, border: '1px solid #e0e7ff', background: '#f8faff' }}>
              <Tabs
                size="small"
                items={[
                  {
                    key: 'terminal',
                    label: '方式一：终端上传',
                    children: (
                      <Space direction="vertical" size={6}>
                        <Text style={{ fontSize: 13 }}>在 PyCharm Terminal 中执行测试后直接上传：</Text>
                        <Text code style={{ display: 'block', padding: '8px 12px', background: '#1e293b', color: '#e2e8f0', borderRadius: 6, fontSize: 12 }}>
                          {`pytest tests/test_auth.py --junitxml=report.xml`}
                          <br />
                          {`curl -X POST http://localhost:8087/api/test-reports/upload \\`}
                          <br />
                          {`  -H "Authorization: Bearer <token>" \\`}
                          <br />
                          {`  -F "project_id=1" -F "file=@report.xml"`}
                        </Text>
                        <Text type="secondary" style={{ fontSize: 12 }}>可在 PyCharm External Tools 中配置一键上传，右键 .xml 直接发送。</Text>
                      </Space>
                    ),
                  },
                  {
                    key: 'autohook',
                    label: '方式二：自动 Hook',
                    children: (
                      <Space direction="vertical" size={6}>
                        <Text style={{ fontSize: 13 }}>项目 <Text code>conftest.py</Text> 中添加，每次 pytest 运行后自动推送：</Text>
                        <Text code style={{ display: 'block', padding: '8px 12px', background: '#1e293b', color: '#e2e8f0', borderRadius: 6, fontSize: 12 }}>
                          {`# conftest.py`}
                          <br />
                          {`import os, subprocess`}
                          <br />
                          {`from datetime import datetime`}
                          <br />
                          <br />
                          {`def pytest_terminal_summary(terminalreporter, exitstatus, config):`}
                          <br />
                          {`    report_file = f"report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xml"`}
                          <br />
                          {`    xml_path = os.path.join(config.rootdir, report_file)`}
                          <br />
                          {`    subprocess.run(["curl", "-X", "POST",`}
                          <br />
                          {`        "http://localhost:8087/api/test-reports/upload",`}
                          <br />
                          {`        "-H", f"Authorization: Bearer {os.getenv('KETEST_TOKEN')}",`}
                          <br />
                          {`        "-F", f"project_id={os.getenv('KETEST_PROJECT_ID', '1')}",`}
                          <br />
                          {`        "-F", f"file=@{xml_path};filename={report_file}"])`}
                        </Text>
                        <Text type="secondary" style={{ fontSize: 12 }}>配置环境变量 <Text code>KETEST_TOKEN</Text> + <Text code>KETEST_PROJECT_ID</Text>，PyCharm Run Configuration 中注入。</Text>
                      </Space>
                    ),
                  },
                  {
                    key: 'plugin',
                    label: '方式三：pytest 插件 ✅',
                    children: (
                      <Space direction="vertical" size={6}>
                        <Text style={{ fontSize: 13 }}>安装 ketest-pytest 插件，所有 pytest 运行自动推送：</Text>
                        <Text code style={{ display: 'block', padding: '8px 12px', background: '#1e293b', color: '#e2e8f0', borderRadius: 6, fontSize: 12 }}>
                          {`# 本地安装`}
                          <br />
                          {`pip install /app/ketest_pytest/dist/ketest_pytest-0.1.0-py3-none-any.whl`}
                        </Text>
                        <Text code style={{ display: 'block', padding: '8px 12px', background: '#1e293b', color: '#e2e8f0', borderRadius: 6, fontSize: 12 }}>
                          {`# pytest.ini 配置`}
                          <br />
                          {`[pytest]`}
                          <br />
                          {`ketest_url = http://localhost:8087`}
                          <br />
                          {`ketest_token = your_token_here`}
                          <br />
                          {`ketest_project_id = 1`}
                        </Text>
                        <Text type="secondary" style={{ fontSize: 12 }}>之后在 PyCharm 中点 Run 或命令行运行 pytest，结果自动上传至 KeTest 时间线。</Text>
                      </Space>
                    ),
                  },
                ]}
              />
            </Card>
          </div>
        )}
        <Tabs
          defaultActiveKey="cases"
          size="large"
          style={{ margin: 0 }}
          tabBarStyle={{ padding: '12px 20px 0', marginBottom: 0 }}
          tabBarExtraContent={{
            right: (
              <Button
                type="link"
                icon={guideOpen ? <DownloadOutlined style={{ transform: 'rotate(270deg)' }} /> : <DownloadOutlined style={{ transform: 'rotate(180deg)' }} />}
                onClick={() => setGuideOpen(!guideOpen)}
                style={{ fontSize: 13, color: '#6366f1', padding: 0, marginRight: 4 }}
              >
                {guideOpen ? '收起使用方式' : '展开使用方式 — 如何接入 PyCharm / 自动上传?'}
              </Button>
            ),
          }}
          items={[
            {
              key: 'cases',
              label: <span><FileTextOutlined /> 测试用例 ({totalCases})</span>,
              children: (
                <div style={{ padding: 16 }}>
                  <Space style={{ marginBottom: 16 }}>
                    <Button
                      icon={<RobotOutlined />}
                      onClick={handleReviewProject}
                      loading={reviewLoading}
                      style={{
                        borderRadius: 20, height: 34, border: 'none',
                        background: 'linear-gradient(135deg, #a78bfa, #8b5cf6)',
                        color: '#fff', fontWeight: 500, fontSize: 13,
                        boxShadow: '0 2px 8px rgba(139,92,246,0.3)',
                      }}
                      onMouseEnter={(e) => { (e.target as HTMLElement).style.opacity = '0.85' }}
                      onMouseLeave={(e) => { (e.target as HTMLElement).style.opacity = '1' }}
                    >
                      AI 评审
                    </Button>
                    <span style={{ position: 'relative', display: 'inline-block' }}>
                      <Button
                        icon={<StarOutlined />}
                        onClick={handleSummarize}
                        loading={summaryLoading}
                        style={{
                          borderRadius: 20, height: 34, border: 'none',
                          background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                          color: '#fff', fontWeight: 500, fontSize: 13,
                          boxShadow: '0 2px 8px rgba(245,158,11,0.3)',
                        }}
                        onMouseEnter={(e) => { (e.target as HTMLElement).style.opacity = '0.85' }}
                        onMouseLeave={(e) => { (e.target as HTMLElement).style.opacity = '1' }}
                      >
                        AI 总结
                      </Button>
                      {hasIteration && (
                        <Tag color="green" style={{ position: 'absolute', top: -8, right: -16, fontSize: 10, lineHeight: '16px', padding: '0 5px', borderRadius: 8 }}>
                          已迭代
                        </Tag>
                      )}
                    </span>
                    <Button
                      icon={<DownloadOutlined />}
                      onClick={handleExport}
                      style={{ borderRadius: 20, height: 34, border: '1px solid #a7f3d0', background: '#ecfdf5', color: '#059669', fontWeight: 500, fontSize: 13 }}
                    >
                      导出
                    </Button>
                    <Button
                      icon={<UploadOutlined />}
                      onClick={() => setImportModalOpen(true)}
                      style={{ borderRadius: 20, height: 34, border: '1px solid #fde68a', background: '#fffbeb', color: '#d97706', fontWeight: 500, fontSize: 13 }}
                    >
                      导入
                    </Button>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={handleCreateCase}
                      style={{ borderRadius: 20, height: 34, border: 'none', background: 'linear-gradient(135deg, #6366f1, #ec4899)', fontWeight: 600, fontSize: 13, boxShadow: '0 2px 8px rgba(236,72,153,0.3)' }}
                      onMouseEnter={(e) => { (e.target as HTMLElement).style.opacity = '0.85' }}
                      onMouseLeave={(e) => { (e.target as HTMLElement).style.opacity = '1' }}
                    >
                      新建用例
                    </Button>
                  </Space>
                  <Table
                    dataSource={cases}
                    columns={caseColumns}
                    rowKey="id"
                    loading={loading}
                    pagination={{
                      current: currentPage, total: totalCases, pageSize,
                      showTotal: (t) => `共 ${t} 条`,
                      showSizeChanger: false, onChange: handlePageChange,
                      position: ['bottomCenter'],
                    }}
                    size="middle"
                  />
                </div>
              ),
            },
            {
              key: 'runs',
              label: <span><BarChartOutlined /> 执行记录 ({runs.length})</span>,
              children: (
                <div style={{ padding: 16 }}>
                  <Table
                    dataSource={runs}
                    columns={runColumns}
                    rowKey="id"
                    loading={loading}
                    pagination={false}
                    size="middle"
                  />
                </div>
              ),
            },
            {
              key: 'reports',
              label: <span><UploadOutlined /> 测试报告 ({reports.length})</span>,
              children: (
                <div style={{ padding: 16 }}>
                  <Space style={{ marginBottom: 16 }}>
                    <Button
                      type="primary"
                      icon={<UploadOutlined />}
                      onClick={() => setReportUploadOpen(true)}
                      style={{ borderRadius: 20, height: 34, border: 'none', background: 'linear-gradient(135deg, #10b981, #059669)', fontWeight: 500, fontSize: 13, boxShadow: '0 2px 8px rgba(16,185,129,0.3)' }}
                    >
                      上传报告
                    </Button>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      支持 JUnit XML (pytest --junitxml) 和 pytest JSON 格式
                    </Text>
                  </Space>
                  <Table
                    dataSource={reports}
                    rowKey="id"
                    loading={reportsLoading}
                    pagination={false}
                    size="middle"
                    columns={[
                      { title: '报告名称', dataIndex: 'name', key: 'name' },
                      { title: '文件', dataIndex: 'raw_file', key: 'raw_file', width: 140 },
                      { title: '总数', dataIndex: 'total', key: 'total', width: 60 },
                      { title: '通过', dataIndex: 'passed', key: 'passed', width: 60, render: (v: number) => <span style={{ color: '#52c41a' }}>{v}</span> },
                      { title: '失败', dataIndex: 'failed', key: 'failed', width: 60, render: (v: number) => <span style={{ color: v > 0 ? '#ff4d4f' : undefined }}>{v}</span> },
                      { title: '耗时', dataIndex: 'duration', key: 'duration', width: 70, render: (v: number) => `${v}s` },
                      {
                        title: '时间', dataIndex: 'created_at', key: 'created_at', width: 160,
                        render: (v: string) => dayjs(v).format('YYYY-MM-DD HH:mm'),
                      },
                      {
                        title: '操作', key: 'action', width: 120,
                        render: (_: unknown, record: any) => (
                          <Space size={4}>
                            <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => handleOpenReportDetail(record.id)} style={{ color: '#6366f1', fontWeight: 500, fontSize: 13 }}>
                              详情
                            </Button>
                            <Popconfirm title="确定删除此报告？" onConfirm={() => handleDeleteReport(record.id)}>
                              <Button type="link" size="small" danger icon={<DeleteOutlined />} style={{ fontWeight: 500, fontSize: 13 }}>
                                删除
                              </Button>
                            </Popconfirm>
                          </Space>
                        ),
                      },
                    ]}
                  />
                </div>
              ),
            },
          ]}
        />
      </Card>

      {/* Case Create/Edit Modal */}
      <Modal
        title={editing ? '编辑用例' : '新建用例'}
        open={modalOpen}
        onOk={handleSubmitCase}
        onCancel={() => setModalOpen(false)}
        width={720}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="title" label="用例标题" rules={[{ required: true, message: '请输入标题' }]}>
            <Input placeholder="例如：用户登录成功" />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} placeholder="用例描述" />
          </Form.Item>
          <Form.Item name="steps" label="测试步骤">
            <Input.TextArea rows={4} placeholder="1. 打开登录页面\n2. 输入用户名和密码\n3. 点击登录按钮" />
          </Form.Item>
          <Form.Item name="expected_result" label="预期结果">
            <Input.TextArea rows={2} placeholder="页面跳转到首页，显示用户昵称" />
          </Form.Item>
        </Form>
      </Modal>

      {/* AI Review Drawer */}
      <Drawer
        title={
          <Space>
            <RobotOutlined style={{ color: '#8b5cf6' }} />
            <span>AI 测试评审</span>
          </Space>
        }
        open={reviewDrawerOpen}
        onClose={() => { setReviewDrawerOpen(false); setReviewResult(null); }}
        width={720}
      >
        {reviewLoading ? (
          <div style={{ padding: '24px 0' }}>
            {/* Loading state with review dimensions */}
            <div style={{ textAlign: 'center', padding: '20px 0 32px' }}>
              <Spin size="large" />
              <div style={{ marginTop: 16, color: '#8b5cf6' }}>AI 正在分析评审...</div>
              <div style={{ marginTop: 8, color: '#a78bfa', fontFamily: 'monospace', fontSize: 22, fontWeight: 600 }}>
                {String(Math.floor(elapsed / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}
              </div>
            </div>

            <div style={{ padding: '0 16px' }}>
              <Text style={{ fontSize: 14, fontWeight: 600, color: '#1a1a2e', display: 'block', marginBottom: 12 }}>
                评审维度
              </Text>
              <Space direction="vertical" style={{ width: '100%' }} size={8}>
                {[
                  { name: '需求覆盖度', desc: '对照需求文档/产品原型，检查正向场景覆盖是否完整，需求点匹配度评估', color: '#6366f1' },
                  { name: '边界与异常覆盖', desc: '边界极值、异常参数、非法输入覆盖是否充分，边界用例数量评估', color: '#a78bfa' },
                  { name: '反向与逆向场景', desc: '反向用例占比分析，逆向操作、中断恢复、取消回滚、并发冲突覆盖', color: '#f59e0b' },
                  { name: '权限与安全校验', desc: '越权访问、身份认证绕过、SQL注入、XSS、敏感信息泄露等安全风险', color: '#ef4444' },
                  { name: '业务互斥规则', desc: '互斥状态、冲突操作、流程依赖、状态流转等业务规则验证', color: '#ec4899' },
                  { name: '重复与冗余检测', desc: '重复用例率评估，检测重复或高度相似的用例', color: '#14b8a6' },
                  { name: '高危场景覆盖', desc: '对照历史缺陷库和过往线上bug，检查高频缺陷场景是否遗漏', color: '#f97316' },
                  { name: '描述与规范性', desc: '用例命名格式是否统一，步骤是否清晰，预期结果是否可验证', color: '#06b6d4' },
                ].map((dim) => (
                  <div
                    key={dim.name}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      padding: '10px 14px', borderRadius: 8,
                      background: '#f8faff', border: '1px solid #e0e7ff',
                    }}
                  >
                    <div
                      style={{
                        width: 8, height: 8, borderRadius: '50%',
                        background: dim.color, flexShrink: 0,
                      }}
                    />
                    <div style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: 500, color: '#1a1a2e' }}>{dim.name}</Text>
                      <div style={{ fontSize: 12, color: '#8b8fa3', marginTop: 1 }}>{dim.desc}</div>
                    </div>
                    <div
                      style={{
                        padding: '2px 10px', borderRadius: 10,
                        background: '#e0e7ff', color: '#6366f1', fontSize: 11,
                      }}
                    >
                      评审中...
                    </div>
                  </div>
                ))}
              </Space>
            </div>
          </div>
        ) : reviewResult ? (
          <Space direction="vertical" style={{ width: '100%' }} size={16}>
            {/* 评审维度 toggle (top right) */}
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                type="link"
                icon={reviewDimOpen ? <DownloadOutlined style={{ transform: 'rotate(270deg)' }} /> : <DownloadOutlined style={{ transform: 'rotate(180deg)' }} />}
                onClick={() => setReviewDimOpen(!reviewDimOpen)}
                style={{ fontSize: 13, color: '#8b5cf6', padding: 0 }}
              >
                {reviewDimOpen ? '收起评审维度' : '评审维度'}
              </Button>
            </div>

            {reviewDimOpen && (
              <Card size="small" style={{ borderLeft: '4px solid #8b5cf6', background: '#fafafe' }}>
                <Row gutter={[16, 12]}>
                  {[
                    { name: '需求覆盖度', desc: '对照需求文档/产品原型，需求点匹配度评估及正向场景覆盖率' },
                    { name: '边界与异常覆盖', desc: '边界极值、异常参数、非法输入覆盖，边界用例数量' },
                    { name: '反向与逆向场景', desc: '反向用例占比，逆向操作、中断恢复、并发冲突覆盖' },
                    { name: '权限与安全校验', desc: '越权访问、SQL注入、XSS、敏感信息泄露等安全风险' },
                    { name: '业务互斥规则', desc: '互斥状态、冲突操作、流程依赖、状态流转验证' },
                    { name: '重复与冗余检测', desc: '重复用例率评估，检测重复或高度相似的用例' },
                    { name: '高危场景覆盖', desc: '对照历史缺陷库和线上bug，检查高频缺陷场景遗漏' },
                    { name: '描述与规范性', desc: '命名格式统一，步骤清晰，预期结果可验证' },
                  ].map((dim) => (
                    <Col key={dim.name} span={12}>
                      <div style={{ padding: '6px 0' }}>
                        <Tag color="purple" style={{ marginRight: 6 }}>{dim.name}</Tag>
                        <Text type="secondary" style={{ fontSize: 12 }}>{dim.desc}</Text>
                      </div>
                    </Col>
                  ))}
                </Row>
              </Card>
            )}

            {/* Overall Score + Tier Summary */}
            <Card size="small" style={{ borderLeft: '4px solid #8b5cf6' }}>
              <Row gutter={16} align="middle">
                <Col span={8} style={{ textAlign: 'center' }}>
                  <Statistic
                    title="总体评分"
                    value={reviewResult.overall_score || 0}
                    suffix="/100"
                    valueStyle={{ color: (reviewResult.overall_score || 0) >= 80 ? '#52c41a' : '#faad14', fontSize: 32 }}
                  />
                </Col>
                <Col span={16}>
                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                    <Text style={{ fontSize: 13 }}>{reviewResult.summary}</Text>
                    <Space>
                      <Tag color="green">可直接落地 {reviewResult.tier_summary?.ready || 0}</Tag>
                      <Tag color="orange">待修改 {reviewResult.tier_summary?.needs_revision || 0}</Tag>
                      <Tag color="red">无效 {reviewResult.tier_summary?.invalid || 0}</Tag>
                    </Space>
                  </Space>
                </Col>
              </Row>
            </Card>

            {/* Dimension Scores */}
            {reviewResult.dimensions?.map((dim: any, i: number) => (
              <Card key={i} size="small" title={
                <Space><Text strong>{dim.name}</Text><Tag color={dim.score >= 80 ? 'green' : dim.score >= 60 ? 'orange' : 'red'}>{dim.score}分 - {dim.level}</Tag></Space>
              }>
                <Text style={{ display: 'block', marginBottom: 8 }}>{dim.comment}</Text>
                {dim.suggestions?.length > 0 && (
                  <ul style={{ margin: 0, paddingLeft: 20 }}>
                    {dim.suggestions.map((s: string, j: number) => <li key={j}><Text type="secondary">{s}</Text></li>)}
                  </ul>
                )}
              </Card>
            ))}

            {/* Case Reviews - Tier Classification */}
            {reviewResult.case_reviews?.length > 0 && (
              <Card size="small" title="用例分级结果" extra={<Tag color="purple">{reviewResult.case_reviews.length} 条</Tag>}>
                {reviewResult.case_reviews.map((cr: any, i: number) => {
                  const tierColor = cr.tier === '可直接落地' ? 'green' : cr.tier === '待修改' ? 'orange' : 'red';
                  return (
                    <Card
                      key={i}
                      size="small"
                      style={{ marginBottom: 8, borderRadius: 6 }}
                      title={
                        <Space>
                          <Tag color={tierColor}>{cr.tier}</Tag>
                          <Text strong style={{ fontSize: 13 }}>{cr.name}</Text>
                        </Space>
                      }
                    >
                      {cr.issues?.length > 0 && (
                        <div style={{ marginBottom: 4 }}>
                          {cr.issues.map((iss: string, j: number) => (
                            <div key={j} style={{ color: '#ff4d4f', fontSize: 12 }}>• {iss}</div>
                          ))}
                        </div>
                      )}
                      {cr.suggestions?.length > 0 && (
                        <div>
                          {cr.suggestions.map((sg: string, j: number) => (
                            <div key={j} style={{ color: '#8b8fa3', fontSize: 12 }}>→ {sg}</div>
                          ))}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </Card>
            )}

            {/* Duplicate Cases */}
            {reviewResult.duplicate_cases?.length > 0 && (
              <Card size="small" title="重复用例检测" extra={<Tag color="red">{reviewResult.duplicate_cases.length}</Tag>}>
                {reviewResult.duplicate_cases.map((dup: any, i: number) => (
                  <Alert
                    key={i}
                    type="warning"
                    message={dup.cases?.join(' vs ')}
                    description={dup.note}
                    style={{ marginBottom: 6, borderRadius: 6 }}
                    showIcon
                  />
                ))}
              </Card>
            )}

            {/* High Risk Modules */}
            {reviewResult.high_risk_modules && (
              <Card size="small" title="高危模块审计">
                <Space direction="vertical" style={{ width: '100%' }} size={8}>
                  {reviewResult.high_risk_modules.covered?.length > 0 && (
                    <div>
                      <Text type="success" style={{ fontSize: 12 }}>✅ 已覆盖：</Text>
                      <Space wrap style={{ marginLeft: 4 }}>{reviewResult.high_risk_modules.covered.map((m: string, i: number) => <Tag key={i} color="green">{m}</Tag>)}</Space>
                    </div>
                  )}
                  {reviewResult.high_risk_modules.needs_review?.length > 0 && (
                    <div>
                      <Text type="warning" style={{ fontSize: 12 }}>⚠️ 需加强审核：</Text>
                      <Space wrap style={{ marginLeft: 4 }}>{reviewResult.high_risk_modules.needs_review.map((m: string, i: number) => <Tag key={i} color="orange">{m}</Tag>)}</Space>
                    </div>
                  )}
                  {reviewResult.high_risk_modules.missing?.length > 0 && (
                    <div>
                      <Text type="danger" style={{ fontSize: 12 }}>❌ 未覆盖：</Text>
                      <Space wrap style={{ marginLeft: 4 }}>{reviewResult.high_risk_modules.missing.map((m: string, i: number) => <Tag key={i} color="red">{m}</Tag>)}</Space>
                    </div>
                  )}
                </Space>
              </Card>
            )}

            {/* Issues */}
            {reviewResult.issues?.length > 0 && (
              <Card size="small" title={`发现问题 (${reviewResult.issues.length})`}>
                {reviewResult.issues.map((issue: any, i: number) => (
                  <Alert
                    key={i}
                    type={issue.severity === '严重' ? 'error' : issue.severity === '一般' ? 'warning' : 'info'}
                    message={<Space><Tag color={issue.severity === '严重' ? 'red' : issue.severity === '一般' ? 'orange' : 'blue'}>{issue.severity}</Tag><Text strong>{issue.related_case}</Text></Space>}
                    description={<div><Text>{issue.description}</Text>{issue.suggestion && <div style={{ marginTop: 4 }}><Text type="secondary">建议：{issue.suggestion}</Text></div>}</div>}
                    style={{ marginBottom: 8, borderRadius: 6 }}
                    showIcon
                  />
                ))}
              </Card>
            )}

            {/* Missing Scenarios */}
            {reviewResult.missing_scenarios?.length > 0 && (
              <Card size="small" title="缺失场景" extra={<Tag color="purple">{reviewResult.missing_scenarios.length}</Tag>}>
                {reviewResult.missing_scenarios.map((s: string, i: number) => (
                  <Alert key={i} message={s} type="warning" style={{ marginBottom: 6, borderRadius: 6 }} showIcon />
                ))}
              </Card>
            )}

            {/* Improvements */}
            {reviewResult.improvements?.length > 0 && (
              <Card size="small" title="优化建议" extra={<Tag color="blue">{reviewResult.improvements.length}</Tag>}>
                {reviewResult.improvements.map((imp: string, i: number) => (
                  <Alert key={i} message={imp} type="info" style={{ marginBottom: 6, borderRadius: 6 }} showIcon />
                ))}
              </Card>
            )}
          </Space>
        ) : null}
      </Drawer>

      {/* Import Modal */}
      <Modal
        title="导入测试用例"
        open={importModalOpen}
        onCancel={() => { setImportModalOpen(false); setImportFile(null); }}
        onOk={handleImportFile}
        confirmLoading={importing}
        okText="导入"
      >
        <div style={{ padding: '24px 0' }}>
          <Upload.Dragger
            accept=".xlsx,.xls"
            showUploadList={false}
            beforeUpload={(file) => {
              const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');
              if (!isExcel) {
                message.error('请上传 .xlsx 或 .xls 格式的文件');
                return Upload.LIST_IGNORE;
              }
              setImportFile(file);
              return false; // prevent auto upload
            }}
            onRemove={() => setImportFile(null)}
          >
            <p className="ant-upload-drag-icon">
              <UploadOutlined />
            </p>
            <p className="ant-upload-text">点击或拖拽 Excel 文件到此区域</p>
            <p className="ant-upload-hint">支持 .xlsx / .xls 格式</p>
          </Upload.Dragger>
          {importFile && (
            <Alert
              type="success"
              message={`已选择: ${importFile.name}`}
              style={{ marginTop: 12, borderRadius: 6 }}
              closable
              onClose={() => setImportFile(null)}
            />
          )}
        </div>
      </Modal>

      {/* Run Detail Drawer */}
      <Drawer
        title={selectedRun ? `执行详情 #${selectedRun.id}` : '执行详情'}
        open={detailDrawerOpen}
        onClose={() => setDetailDrawerOpen(false)}
        width={700}
      >
        {selectedRun && (
          <>
            <Card size="small" style={{ marginBottom: 16 }}>
              <Space direction="vertical" style={{ width: '100%' }}>
                <Space>
                  <Text strong>状态：</Text>
                  <Tag color={statusColor[selectedRun.status]}>
                    {statusText[selectedRun.status] || selectedRun.status}
                  </Tag>
                </Space>
                <Space>
                  <Text strong>总计：</Text>
                  <Text>{selectedRun.total} 个</Text>
                  <Text style={{ color: '#52c41a' }}>通过 {selectedRun.passed}</Text>
                  <Text style={{ color: selectedRun.failed > 0 ? '#ff4d4f' : undefined }}>
                    失败 {selectedRun.failed}
                  </Text>
                  <Text style={{ color: selectedRun.errors > 0 ? '#faad14' : undefined }}>
                    错误 {selectedRun.errors}
                  </Text>
                </Space>
                {selectedRun.summary && (
                  <Text code style={{ whiteSpace: 'pre-wrap', padding: 8, background: '#f5f5f5' }}>
                    {selectedRun.summary}
                  </Text>
                )}
              </Space>
            </Card>

            {selectedRun.details && selectedRun.details.length > 0 ? (
              selectedRun.details.map((detail: any, idx: number) => (
                <Card
                  key={idx}
                  size="small"
                  title={detail.title || `用例 #${detail.test_case_id}`}
                  style={{ marginBottom: 8 }}
                  extra={
                    <Tag color={detail.failed > 0 || detail.errors > 0 ? 'red' : 'green'}>
                      {detail.passed}/{detail.total} 通过
                    </Tag>
                  }
                >
                  <Text code style={{ whiteSpace: 'pre-wrap', display: 'block', maxHeight: 300, overflow: 'auto', fontSize: 12, background: '#f6f8fa', padding: 12, borderRadius: 4 }}>
                    {detail.output || '无输出'}
                  </Text>
                </Card>
              ))
            ) : (
              <Alert message="暂无详细执行结果" type="info" />
            )}
          </>
        )}
      </Drawer>

      {/* AI Summary Drawer */}
      <Drawer
        title={
          <Space>
            <RobotOutlined style={{ color: '#6366f1' }} />
            <span>AI 项目总结</span>
            {summaryResult?.project_name && (
              <Text style={{ fontSize: 13, color: '#8b8fa3' }}>({summaryResult.project_name})</Text>
            )}
          </Space>
        }
        open={summaryDrawerOpen}
        onClose={() => { setSummaryDrawerOpen(false); setSummaryResult(null); }}
        width={720}
      >
        {summaryLoading ? (
          <div style={{ textAlign: 'center', padding: 60 }}>
            <Spin size="large" />
            <div style={{ marginTop: 16, color: '#6366f1' }}>AI 正在深度分析项目数据...</div>
          </div>
        ) : summaryResult ? (
          <Space direction="vertical" style={{ width: '100%' }} size={16}>
            {/* Quality Score */}
            <Card size="small" style={{ borderLeft: '4px solid #6366f1' }}>
              <Row gutter={16} align="middle">
                <Col span={8} style={{ textAlign: 'center' }}>
                  <Statistic
                    title="质量评分"
                    value={summaryResult.quality_score || 0}
                    suffix="/100"
                    valueStyle={{ color: (summaryResult.quality_score || 0) >= 80 ? '#52c41a' : summaryResult.quality_score >= 60 ? '#faad14' : '#ff4d4f', fontSize: 32 }}
                  />
                </Col>
                <Col span={16}>
                  <Text style={{ fontSize: 13 }}>{summaryResult.summary}</Text>
                </Col>
              </Row>
            </Card>

            {/* Defect Analysis */}
            {summaryResult.defect_analysis?.by_type?.length > 0 && (
              <Card size="small" title="缺陷分析" extra={<Tag color="red">共 {summaryResult.defect_analysis.total_defects || 0} 个</Tag>}>
                <Space direction="vertical" style={{ width: '100%' }} size={12}>
                  {summaryResult.defect_analysis.by_type.map((dt: any, i: number) => (
                    <div key={i}>
                      <Space>
                        <Text strong>{dt.type}</Text>
                        <Tag color="red">{dt.count} 个</Tag>
                        <Text type="secondary">{dt.ratio}</Text>
                      </Space>
                      {dt.examples?.length > 0 && (
                        <ul style={{ margin: '4px 0 0', paddingLeft: 20 }}>
                          {dt.examples.map((ex: string, j: number) => (
                            <li key={j}><Text type="secondary" style={{ fontSize: 12 }}>{ex}</Text></li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                  {summaryResult.defect_analysis.root_causes?.length > 0 && (
                    <div style={{ marginTop: 8 }}>
                      <Text strong style={{ fontSize: 13 }}>根本原因：</Text>
                      <ul style={{ margin: '4px 0 0', paddingLeft: 20 }}>
                        {summaryResult.defect_analysis.root_causes.map((rc: string, i: number) => (
                          <li key={i}><Text type="secondary">{rc}</Text></li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Space>
              </Card>
            )}

            {/* Coverage Analysis */}
            {summaryResult.coverage_analysis?.overall_coverage && (
              <Card size="small" title="覆盖度分析">
                <Space direction="vertical" style={{ width: '100%' }} size={8}>
                  <Tag color={summaryResult.coverage_analysis.overall_coverage === '良好' ? 'green' : summaryResult.coverage_analysis.overall_coverage === '一般' ? 'orange' : 'red'}>
                    总体覆盖：{summaryResult.coverage_analysis.overall_coverage}
                  </Tag>
                  <div><Text type="secondary">正向场景：</Text>{summaryResult.coverage_analysis.positive_scenarios}</div>
                  <div><Text type="secondary">负向场景：</Text>{summaryResult.coverage_analysis.negative_scenarios}</div>
                  <div><Text type="secondary">边界场景：</Text>{summaryResult.coverage_analysis.boundary_scenarios}</div>
                  {summaryResult.coverage_analysis.risk_modules?.length > 0 && (
                    <>
                      <Text strong style={{ marginTop: 8, display: 'block' }}>风险模块：</Text>
                      {summaryResult.coverage_analysis.risk_modules.map((rm: any, i: number) => {
                        const color = rm.risk === '高' ? 'red' : rm.risk === '中' ? 'orange' : 'blue';
                        return (
                          <Alert
                            key={i}
                            type={rm.risk === '高' ? 'error' : rm.risk === '中' ? 'warning' : 'info'}
                            message={<Space><Tag color={color}>{rm.module}</Tag><Text>{rm.coverage}</Text></Space>}
                            description={rm.suggestion}
                            style={{ borderRadius: 6 }}
                            showIcon
                          />
                        );
                      })}
                    </>
                  )}
                </Space>
              </Card>
            )}

            {/* Execution Analysis */}
            {summaryResult.execution_analysis?.total_runs > 0 && (
              <Card size="small" title="执行分析">
                <Row gutter={16} style={{ marginBottom: 12 }}>
                  <Col span={6}><Statistic title="执行次数" value={summaryResult.execution_analysis.total_runs} /></Col>
                  <Col span={6}><Statistic title="用例总数" value={summaryResult.execution_analysis.total_cases} /></Col>
                  <Col span={6}>
                    <Statistic
                      title="通过率"
                      value={summaryResult.execution_analysis.pass_rate || '0%'}
                      valueStyle={{ color: summaryResult.execution_analysis.pass_rate >= '80%' ? '#52c41a' : '#ff4d4f' }}
                    />
                  </Col>
                  <Col span={6}>
                    <Statistic
                      title="趋势"
                      value={summaryResult.execution_analysis.trend || '-'}
                      valueStyle={{ fontSize: 16 }}
                    />
                  </Col>
                </Row>
                {summaryResult.execution_analysis.flaky_cases?.length > 0 && (
                  <div>
                    <Text strong style={{ fontSize: 13 }}>不稳定用例：</Text>
                    {summaryResult.execution_analysis.flaky_cases.map((fc: any, i: number) => (
                      <Alert
                        key={i}
                        type="warning"
                        message={fc.name}
                        description={fc.issue}
                        style={{ marginTop: 6, borderRadius: 6 }}
                        showIcon
                      />
                    ))}
                  </div>
                )}
              </Card>
            )}

            {/* AI Generation Optimization */}
            {summaryResult.ai_generation_optimization?.strengths?.length > 0 && (
              <Card size="small" title="AI 生成迭代优化" style={{ borderLeft: '4px solid #8b5cf6' }}>
                <Space direction="vertical" style={{ width: '100%' }} size={12}>
                  {summaryResult.ai_generation_optimization.strengths?.length > 0 && (
                    <div>
                      <Text type="success" style={{ fontWeight: 600 }}>✅ 优势：</Text>
                      <ul style={{ margin: '4px 0 0', paddingLeft: 20 }}>
                        {summaryResult.ai_generation_optimization.strengths.map((s: string, i: number) => (
                          <li key={i}><Text type="secondary">{s}</Text></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {summaryResult.ai_generation_optimization.weaknesses?.length > 0 && (
                    <div>
                      <Text type="danger" style={{ fontWeight: 600 }}>❌ 不足：</Text>
                      <ul style={{ margin: '4px 0 0', paddingLeft: 20 }}>
                        {summaryResult.ai_generation_optimization.weaknesses.map((w: string, i: number) => (
                          <li key={i}><Text type="secondary">{w}</Text></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {summaryResult.ai_generation_optimization.prompt_adjustments?.length > 0 && (
                    <div>
                      <Text strong style={{ color: '#6366f1' }}>生成提示词优化建议：</Text>
                      {summaryResult.ai_generation_optimization.prompt_adjustments.map((pa: string, i: number) => (
                        <Alert key={i} message={pa} type="info" style={{ marginTop: 6, borderRadius: 6 }} showIcon />
                      ))}
                    </div>
                  )}
                  {summaryResult.ai_generation_optimization.review_criteria_adjustments?.length > 0 && (
                    <div>
                      <Text strong style={{ color: '#8b5cf6' }}>评审标准优化建议：</Text>
                      {summaryResult.ai_generation_optimization.review_criteria_adjustments.map((rc: string, i: number) => (
                        <Alert key={i} message={rc} type="info" style={{ marginTop: 6, borderRadius: 6 }} showIcon />
                      ))}
                    </div>
                  )}
                  <div style={{ textAlign: 'center', paddingTop: 8, borderTop: '1px solid #f0f0f0' }}>
                    <Button
                      type="primary"
                      icon={<FileTextOutlined />}
                      onClick={handleSaveIteration}
                      loading={savingIteration}
                      style={{
                        borderRadius: 20, border: 'none',
                        background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
                        boxShadow: '0 2px 8px rgba(99,102,241,0.3)',
                      }}
                    >
                      {hasIteration ? '更新迭代记录' : '迭代至后续评审'}
                    </Button>
                    <div style={{ marginTop: 6 }}>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        将优化建议保存到项目，后续 AI 评审将自动参考这些改进要点
                      </Text>
                    </div>
                  </div>
                </Space>
              </Card>
            )}

            {/* Lessons Learned */}
            {summaryResult.lessons_learned?.length > 0 && (
              <Card size="small" title="经验教训" extra={<Tag color="purple">{summaryResult.lessons_learned.length}</Tag>}>
                {summaryResult.lessons_learned.map((ll: string, i: number) => (
                  <Alert key={i} message={ll} type="success" style={{ marginBottom: 6, borderRadius: 6 }} showIcon />
                ))}
              </Card>
            )}

            {/* Action Items */}
            {summaryResult.action_items?.length > 0 && (
              <Card size="small" title="改进措施">
                {summaryResult.action_items.map((ai: any, i: number) => {
                  const priorityColor = ai.priority === '高' ? 'red' : ai.priority === '中' ? 'orange' : 'blue';
                  return (
                    <Card
                      key={i}
                      size="small"
                      style={{ marginBottom: 8, borderRadius: 6 }}
                      title={
                        <Space>
                          <Tag color={priorityColor}>{ai.priority}</Tag>
                          <Text strong>{ai.item}</Text>
                        </Space>
                      }
                      extra={<Tag color="purple">{ai.target}</Tag>}
                    />
                  );
                })}
              </Card>
            )}
          </Space>
        ) : null}
      </Drawer>

      {/* Report Upload Modal */}
      <Modal
        title="上传测试报告"
        open={reportUploadOpen}
        onCancel={() => { setReportUploadOpen(false); setReportUploadFile(null); }}
        onOk={handleUploadReport}
        confirmLoading={reportUploading}
        okText="上传"
      >
        <div style={{ padding: '24px 0' }}>
          <Upload.Dragger
            accept=".xml,.json"
            showUploadList={false}
            beforeUpload={(file) => {
              const valid = file.name.endsWith('.xml') || file.name.endsWith('.json');
              if (!valid) { message.error('请上传 .xml 或 .json 文件'); return Upload.LIST_IGNORE; }
              setReportUploadFile(file);
              return false;
            }}
            onRemove={() => setReportUploadFile(null)}
          >
            <p className="ant-upload-drag-icon"><UploadOutlined /></p>
            <p className="ant-upload-text">点击或拖拽测试报告文件</p>
            <p className="ant-upload-hint">支持 JUnit XML (pytest --junitxml) 和 pytest JSON 格式</p>
          </Upload.Dragger>
          {reportUploadFile && (
            <Alert type="success" message={`已选择: ${reportUploadFile.name}`} style={{ marginTop: 12, borderRadius: 6 }} closable onClose={() => setReportUploadFile(null)} />
          )}
        </div>
      </Modal>

      {/* Report Detail Drawer */}
      <Drawer
        title={selectedReport ? (selectedReport.name || `报告 #${selectedReport.id}`) : '测试报告详情'}
        open={reportDetailDrawerOpen}
        onClose={() => { setReportDetailDrawerOpen(false); setSelectedReport(null); }}
        width={700}
      >
        {reportDetailLoading ? (
          <div style={{ textAlign: 'center', padding: 60 }}><Spin size="large" /></div>
        ) : selectedReport ? (
          <Space direction="vertical" style={{ width: '100%' }} size={16}>
            <Card size="small" style={{ borderLeft: '4px solid #10b981' }}>
              <Row gutter={16}>
                <Col span={6}><Statistic title="总数" value={selectedReport.total} /></Col>
                <Col span={6}>
                  <Statistic title="通过" value={selectedReport.passed} valueStyle={{ color: '#52c41a' }} suffix={`/ ${selectedReport.total}`} />
                </Col>
                <Col span={6}>
                  <Statistic title="失败" value={selectedReport.failed} valueStyle={{ color: selectedReport.failed > 0 ? '#ff4d4f' : undefined }} />
                </Col>
                <Col span={6}><Statistic title="耗时" value={selectedReport.duration} suffix="s" /></Col>
              </Row>
              <div style={{ marginTop: 8 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  文件: {selectedReport.raw_file || '-'} · 时间: {dayjs(selectedReport.created_at).format('YYYY-MM-DD HH:mm')}
                </Text>
              </div>
            </Card>

            {selectedReport.details?.length > 0 ? (
              <Table
                dataSource={selectedReport.details}
                rowKey={(_, i) => String(i)}
                size="small"
                pagination={{ pageSize: 20, showTotal: (t) => `共 ${t} 条` }}
                columns={[
                  { title: '用例名称', dataIndex: 'name', key: 'name', ellipsis: true },
                  {
                    title: '结果', dataIndex: 'result', key: 'result', width: 80,
                    render: (v: string) => {
                      const color = v === 'passed' ? 'green' : v === 'failed' ? 'red' : v === 'error' ? 'orange' : 'default';
                      return <Tag color={color}>{v}</Tag>;
                    },
                  },
                  { title: '耗时', dataIndex: 'time', key: 'time', width: 70, render: (v: number) => `${v}s` },
                  {
                    title: '信息', dataIndex: 'message', key: 'message', width: 200,
                    render: (v: string) => v ? <Text code style={{ fontSize: 11, wordBreak: 'break-all' }}>{v.slice(0, 100)}</Text> : '-',
                  },
                ]}
              />
            ) : (
              <Alert message="报告中无详细用例数据" type="info" />
            )}
          </Space>
        ) : null}
      </Drawer>
    </>
  );
};

export default ProjectDetail;
