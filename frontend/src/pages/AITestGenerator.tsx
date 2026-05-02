import React, { useState, useEffect, useRef } from 'react';
import {
  Card, Input, Button, Select, Typography, Space, Tag, message,
  Row, Col, Table, Spin, Alert, Drawer, Statistic,
} from 'antd';
import {
  RobotOutlined, ThunderboltOutlined, DownloadOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { aiAPI, projectAPI } from '../api';

const { TextArea } = Input;
const { Text, Title } = Typography;

interface TestCaseItem {
  name: string;
  test_type: string;
  preconditions: string;
  steps: string;
  expected_result: string;
  priority: string;
}

interface GenerateResult {
  feature: string;
  summary: string;
  test_cases: TestCaseItem[];
  count?: number;
  excel_url?: string | null;
}

interface Project {
  id: number;
  name: string;
}

const AITestGenerator: React.FC = () => {
  const [requirement, setRequirement] = useState('');
  const [projectId, setProjectId] = useState<number | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviewDrawerOpen, setReviewDrawerOpen] = useState(false);
  const [reviewResult, setReviewResult] = useState<any>(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewElapsed, setReviewElapsed] = useState(0);
  const [reviewDimOpen, setReviewDimOpen] = useState(false);
  const reviewTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (reviewLoading) {
      setReviewElapsed(0);
      reviewTimerRef.current = setInterval(() => {
        setReviewElapsed((prev) => prev + 1);
      }, 1000);
    } else {
      if (reviewTimerRef.current) clearInterval(reviewTimerRef.current);
      setReviewElapsed(0);
    }
    return () => {
      if (reviewTimerRef.current) clearInterval(reviewTimerRef.current);
    };
  }, [reviewLoading]);

  const examples = [
    '用户注册功能：用户输入用户名、邮箱、密码进行注册，需要校验用户名唯一性、邮箱格式、密码强度，注册成功后发送验证邮件。',
    '商品搜索功能：用户在搜索框输入关键词，系统返回匹配的商品列表，支持按价格、销量排序，支持分页展示。',
    '文件上传功能：用户选择文件上传，支持jpg/png/pdf格式，单文件不超过10MB，上传后显示进度条，完成后返回文件URL。',
  ];

  useEffect(() => {
    projectAPI.list().then((res) => setProjects(res.data));
  }, []);

  const handleGenerate = async () => {
    if (!requirement.trim()) {
      message.warning('请输入需求描述');
      return;
    }
    setGenerating(true);
    setError(null);
    setResult(null);
    try {
      const res = await aiAPI.generate(requirement);
      setResult(res.data);
    } catch (e: any) {
      const msg = e.response?.data?.detail || '生成失败';
      setError(msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!projectId) {
      message.warning('请选择目标项目');
      return;
    }
    if (!result || !result.test_cases?.length) {
      message.warning('没有可保存的测试用例');
      return;
    }
    setSaving(true);
    try {
      const res = await aiAPI.generateAndSave(requirement, projectId);
      const saved = res.data;
      message.success(`成功保存 ${saved.count} 个测试用例`);
      setResult({
        ...result,
        excel_url: saved.excel_url,
        count: saved.count,
      });
    } catch (e: any) {
      const msg = e.response?.data?.detail || '保存失败';
      message.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleReview = async () => {
    if (!result || !result.test_cases?.length) {
      message.warning('没有可评审的测试用例');
      return;
    }
    setReviewLoading(true);
    setReviewDrawerOpen(true);
    setReviewResult(null);
    try {
      const res = await aiAPI.review(result.test_cases, requirement);
      setReviewResult(res.data);
    } catch (e: any) {
      const msg = e.response?.data?.detail || '评审失败';
      message.error(msg);
      setReviewDrawerOpen(false);
    } finally {
      setReviewLoading(false);
    }
  };

  const priorityColor: Record<string, string> = {
    P0: 'red', P1: 'orange', P2: 'blue',
  };

  const columns = [
    {
      title: '用例名称', dataIndex: 'name', key: 'name', width: 250,
      render: (v: string) => <Text strong>{v}</Text>,
    },
    {
      title: '类型', dataIndex: 'test_type', key: 'test_type', width: 100,
      render: (v: string) => <Tag>{v}</Tag>,
    },
    {
      title: '前置条件', dataIndex: 'preconditions', key: 'preconditions',
      ellipsis: true,
    },
    {
      title: '测试步骤', dataIndex: 'steps', key: 'steps', width: 300,
      render: (v: string) => (
        <Text code style={{ whiteSpace: 'pre-wrap', fontSize: 12, background: '#f6f8fa', padding: 4, borderRadius: 4, display: 'block' }}>
          {v}
        </Text>
      ),
    },
    {
      title: '预期结果', dataIndex: 'expected_result', key: 'expected_result', width: 200,
    },
    {
      title: '优先级', dataIndex: 'priority', key: 'priority', width: 80,
      render: (v: string) => <Tag color={priorityColor[v]}>{v}</Tag>,
    },
  ];

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      handleGenerate();
    }
  };

  return (
    <div>
      {/* Input Section */}
      <Card
        style={{
          borderRadius: 10,
          border: '1px solid rgba(99,102,241,0.15)',
          background: 'linear-gradient(135deg, #fafafe 0%, #f0f0ff 100%)',
        }}
      >
        <Row gutter={24} align="middle">
          <Col flex="auto">
            <Space direction="vertical" style={{ width: '100%' }} size={12}>
              <Space>
                <div
                  style={{
                    width: 36, height: 36, borderRadius: 8,
                    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <RobotOutlined style={{ color: '#fff', fontSize: 18 }} />
                </div>
                <Title level={4} style={{ margin: 0 }}>AI 测试用例生成器</Title>
                <Tag color="purple" style={{ marginLeft: 8 }}>DeepSeek</Tag>
              </Space>

              <TextArea
                value={requirement}
                onChange={(e) => setRequirement(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="输入功能需求描述，例如：&#10;用户登录功能：用户输入用户名和密码进行登录，支持记住密码功能，连续5次失败后账号锁定30分钟..."
                rows={5}
                style={{ borderRadius: 8, fontSize: 14 }}
              />

              <Row gutter={12}>
                <Col flex="auto">
                  <Space wrap>
                    <Text style={{ fontSize: 12, color: '#999' }}>示例需求：</Text>
                    {examples.map((ex, i) => (
                      <Button
                        key={i}
                        type="link"
                        size="small"
                        style={{ fontSize: 12, padding: 0 }}
                        onClick={() => setRequirement(ex)}
                      >
                        {['注册功能', '搜索功能', '上传功能'][i]}
                      </Button>
                    ))}
                    <Text style={{ fontSize: 12, color: '#ccc' }}>|</Text>
                    <Text style={{ fontSize: 12, color: '#999' }}>Ctrl+Enter 生成</Text>
                  </Space>
                </Col>
              </Row>
            </Space>
          </Col>
          <Col>
            <Space direction="vertical" size={12}>
              <Select
                placeholder="选择目标项目"
                style={{ width: 200 }}
                value={projectId}
                onChange={setProjectId}
                allowClear
                options={projects.map((p) => ({ value: p.id, label: p.name }))}
              />
              <Button
                type="primary"
                icon={<ThunderboltOutlined />}
                onClick={handleGenerate}
                loading={generating}
                size="large"
                block
                style={{
                  height: 40,
                  borderRadius: 8,
                  background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  border: 'none',
                }}
              >
                {generating ? 'AI 分析中...' : 'AI 生成用例'}
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Error */}
      {error && (
        <Alert
          type="error"
          message={error}
          style={{ marginTop: 16, borderRadius: 8 }}
          closable
          onClose={() => setError(null)}
        />
      )}

      {/* Loading */}
      {generating && !result && (
        <Card style={{ marginTop: 16, borderRadius: 10, textAlign: 'center', padding: 40 }}>
          <Spin size="large" />
          <div style={{ marginTop: 16 }}>
            <Text style={{ color: '#6366f1', fontSize: 15 }}>AI 正在分析需求并生成测试用例...</Text>
          </div>
        </Card>
      )}

      {/* Results */}
      {result && result.test_cases && (
        <>
          <Card
            style={{ marginTop: 16, borderRadius: 10 }}
            title={
              <Space>
                <RobotOutlined style={{ color: '#6366f1' }} />
                <span>生成结果：{result.feature}</span>
                <Tag color="purple">{result.test_cases.length} 个用例</Tag>
                {result.count && <Tag color="green">已保存 {result.count} 个</Tag>}
              </Space>
            }
            extra={
              <Space>
                {result.excel_url && (
                  <Button
                    icon={<DownloadOutlined />}
                    href={result.excel_url}
                    target="_blank"
                  >
                    下载 Excel
                  </Button>
                )}
                <Button
                  icon={<RobotOutlined />}
                  onClick={handleReview}
                >
                  AI 评审
                </Button>
                <Button
                  type="primary"
                  icon={<SaveOutlined />}
                  onClick={handleSave}
                  loading={saving}
                  disabled={!projectId}
                >
                  保存到项目
                </Button>
              </Space>
            }
          >
            {result.summary && (
              <Alert
                message={result.summary}
                type="info"
                style={{ marginBottom: 16, borderRadius: 6 }}
                showIcon
              />
            )}
            <Table
              dataSource={result.test_cases}
              columns={columns}
              rowKey={(_, i) => String(i)}
              pagination={false}
              size="small"
              scroll={{ x: 1000 }}
            />
          </Card>
        </>
      )}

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
            <div style={{ textAlign: 'center', padding: '20px 0 32px' }}>
              <Spin size="large" />
              <div style={{ marginTop: 16, color: '#8b5cf6' }}>AI 正在分析评审...</div>
              <div style={{ marginTop: 8, color: '#a78bfa', fontFamily: 'monospace', fontSize: 22, fontWeight: 600 }}>
                {String(Math.floor(reviewElapsed / 60)).padStart(2, '0')}:{String(reviewElapsed % 60).padStart(2, '0')}
              </div>
            </div>
            <div style={{ padding: '0 16px' }}>
              <Text style={{ fontSize: 14, fontWeight: 600, color: '#1a1a2e', display: 'block', marginBottom: 12 }}>评审维度</Text>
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
                  <div key={dim.name} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 8, background: '#f8faff', border: '1px solid #e0e7ff' }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: dim.color, flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: 500, color: '#1a1a2e' }}>{dim.name}</Text>
                      <div style={{ fontSize: 12, color: '#8b8fa3', marginTop: 1 }}>{dim.desc}</div>
                    </div>
                    <div style={{ padding: '2px 10px', borderRadius: 10, background: '#e0e7ff', color: '#6366f1', fontSize: 11 }}>评审中...</div>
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
                      title={<Space><Tag color={tierColor}>{cr.tier}</Tag><Text strong style={{ fontSize: 13 }}>{cr.name}</Text></Space>}
                    >
                      {cr.issues?.length > 0 && <div style={{ marginBottom: 4 }}>{cr.issues.map((iss: string, j: number) => <div key={j} style={{ color: '#ff4d4f', fontSize: 12 }}>• {iss}</div>)}</div>}
                      {cr.suggestions?.length > 0 && <div>{cr.suggestions.map((sg: string, j: number) => <div key={j} style={{ color: '#8b8fa3', fontSize: 12 }}>→ {sg}</div>)}</div>}
                    </Card>
                  );
                })}
              </Card>
            )}

            {/* Duplicate Cases */}
            {reviewResult.duplicate_cases?.length > 0 && (
              <Card size="small" title="重复用例检测" extra={<Tag color="red">{reviewResult.duplicate_cases.length}</Tag>}>
                {reviewResult.duplicate_cases.map((dup: any, i: number) => (
                  <Alert key={i} type="warning" message={dup.cases?.join(' vs ')} description={dup.note} style={{ marginBottom: 6, borderRadius: 6 }} showIcon />
                ))}
              </Card>
            )}

            {/* High Risk Modules */}
            {reviewResult.high_risk_modules && (
              <Card size="small" title="高危模块审计">
                <Space direction="vertical" style={{ width: '100%' }} size={8}>
                  {reviewResult.high_risk_modules.covered?.length > 0 && (
                    <div><Text type="success" style={{ fontSize: 12 }}>✅ 已覆盖：</Text><Space wrap style={{ marginLeft: 4 }}>{reviewResult.high_risk_modules.covered.map((m: string, i: number) => <Tag key={i} color="green">{m}</Tag>)}</Space></div>
                  )}
                  {reviewResult.high_risk_modules.needs_review?.length > 0 && (
                    <div><Text type="warning" style={{ fontSize: 12 }}>⚠️ 需加强审核：</Text><Space wrap style={{ marginLeft: 4 }}>{reviewResult.high_risk_modules.needs_review.map((m: string, i: number) => <Tag key={i} color="orange">{m}</Tag>)}</Space></div>
                  )}
                  {reviewResult.high_risk_modules.missing?.length > 0 && (
                    <div><Text type="danger" style={{ fontSize: 12 }}>❌ 未覆盖：</Text><Space wrap style={{ marginLeft: 4 }}>{reviewResult.high_risk_modules.missing.map((m: string, i: number) => <Tag key={i} color="red">{m}</Tag>)}</Space></div>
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
    </div>
  );
};

export default AITestGenerator;
