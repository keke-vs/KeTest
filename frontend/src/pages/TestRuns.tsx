import React, { useEffect, useState } from 'react';
import {
  Card, Row, Col, Statistic, Table, Tag, Typography, Spin, Space,
} from 'antd';
import {
  BarChartOutlined, CheckCircleOutlined, CloseCircleOutlined,
  WarningOutlined, RiseOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import dayjs from 'dayjs';
import { statsAPI } from '../api';

const { Text } = Typography;

interface RunSummary {
  id: number;
  status: string;
  total: number;
  passed: number;
  failed: number;
  errors: number;
  created_at: string | null;
}

interface StatsData {
  total_runs: number;
  total_passed: number;
  total_failed: number;
  total_errors: number;
  total_tests: number;
  recent_runs: RunSummary[];
}

const statusColor: Record<string, string> = {
  pending: 'default', running: 'processing', passed: 'green',
  failed: 'red', error: 'red',
};
const statusText: Record<string, string> = {
  pending: '待执行', running: '执行中', passed: '通过',
  failed: '失败', error: '错误',
};

const TestRuns: React.FC = () => {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const res = await statsAPI.summary();
      setStats(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchStats(); }, []);

  if (loading || !stats) {
    return <Spin style={{ display: 'block', marginTop: 120 }} size="large" />;
  }

  const passRate = stats.total_tests > 0
    ? Math.round((stats.total_passed / stats.total_tests) * 100)
    : 0;

  // ── ECharts: Pass rate trend ──
  const recentForChart = [...stats.recent_runs].reverse().slice(-15);
  const trendOption = {
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(255,255,255,0.9)',
      borderColor: '#e8e8e8',
      borderWidth: 1,
      textStyle: { color: '#333', fontSize: 12 },
      formatter: (params: any) => {
        const item = params[0];
        const run = recentForChart[item.dataIndex];
        const date = run.created_at ? dayjs(run.created_at).format('MM-DD HH:mm') : '-';
        return `
          <div style="font-weight:600;margin-bottom:4px">#${run.id} - ${date}</div>
          <div>通过: ${run.passed} / ${run.total}</div>
          <div>通过率: ${run.total > 0 ? Math.round(run.passed/run.total*100) : 0}%</div>
        `;
      },
    },
    grid: { top: 20, right: 20, bottom: 25, left: 45 },
    xAxis: {
      type: 'category',
      data: recentForChart.map((r) => {
        const date = r.created_at ? dayjs(r.created_at).format('MM/DD') : '-';
        return `#${r.id}\n${date}`;
      }),
      axisLabel: { fontSize: 11, color: '#999', interval: 0 },
      axisLine: { show: false },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      max: 100,
      splitLine: { lineStyle: { color: '#f0f0f0', type: 'dashed' } },
      axisLabel: { fontSize: 11, color: '#999', formatter: '{value}%' },
    },
    series: [{
      type: 'line',
      smooth: true,
      data: recentForChart.map((r) =>
        r.total > 0 ? Math.round((r.passed / r.total) * 100) : 0
      ),
      symbol: 'circle',
      symbolSize: 8,
      lineStyle: { width: 3, color: '#6366f1' },
      itemStyle: { color: '#6366f1' },
      areaStyle: {
        color: {
          type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(99,102,241,0.25)' },
            { offset: 1, color: 'rgba(99,102,241,0.02)' },
          ],
        },
      },
      markLine: {
        silent: true,
        data: [{ yAxis: 80, label: { formatter: '80%', color: '#999', fontSize: 11 } }],
        lineStyle: { color: '#ff4d4f', type: 'dashed', width: 1 },
      },
    }],
  };

  // ── ECharts: Pie chart ──
  const pieOption = {
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(255,255,255,0.9)',
      borderColor: '#e8e8e8',
      borderWidth: 1,
      formatter: '{b}: {c} ({d}%)',
    },
    series: [{
      type: 'pie',
      radius: ['50%', '75%'],
      avoidLabelOverlap: true,
      padAngle: 3,
      itemStyle: { borderRadius: 6 },
      label: { show: true, fontSize: 12, color: '#666' },
      labelLine: { length: 15, length2: 10 },
      data: [
        { value: stats.total_passed, name: '通过', itemStyle: { color: '#52c41a' } },
        { value: stats.total_failed, name: '失败', itemStyle: { color: '#ff4d4f' } },
        { value: stats.total_errors, name: '错误', itemStyle: { color: '#faad14' } },
      ],
    }],
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 60 },
    {
      title: '状态', dataIndex: 'status', key: 'status', width: 80,
      render: (s: string) => <Tag color={statusColor[s]}>{statusText[s] || s}</Tag>,
    },
    { title: '总数', dataIndex: 'total', key: 'total', width: 60 },
    {
      title: '通过', dataIndex: 'passed', key: 'passed', width: 60,
      render: (v: number) => <span style={{ color: '#52c41a', fontWeight: 500 }}>{v}</span>,
    },
    {
      title: '失败', dataIndex: 'failed', key: 'failed', width: 60,
      render: (v: number) => <span style={{ color: v > 0 ? '#ff4d4f' : undefined }}>{v}</span>,
    },
    {
      title: '通过率', key: 'rate', width: 80,
      render: (_: unknown, r: RunSummary) => {
        const rate = r.total > 0 ? Math.round((r.passed / r.total) * 100) : 0;
        const color = rate >= 80 ? '#52c41a' : rate >= 50 ? '#faad14' : '#ff4d4f';
        return <span style={{ color, fontWeight: 600 }}>{rate}%</span>;
      },
    },
    {
      title: '时间', dataIndex: 'created_at', key: 'created_at', width: 170,
      render: (v: string | null) => v ? dayjs(v).format('YYYY-MM-DD HH:mm') : '-',
    },
  ];

  return (
    <div>
      {/* Summary Cards */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card style={{ borderRadius: 10, borderLeft: '3px solid #6366f1' }} hoverable>
            <Statistic
              title="总执行次数"
              value={stats.total_runs}
              prefix={<BarChartOutlined style={{ color: '#6366f1' }} />}
              valueStyle={{ color: '#6366f1' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card style={{ borderRadius: 10, borderLeft: '3px solid #52c41a' }} hoverable>
            <Statistic
              title="总通过用例"
              value={stats.total_passed}
              prefix={<CheckCircleOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card style={{ borderRadius: 10, borderLeft: '3px solid #ff4d4f' }} hoverable>
            <Statistic
              title="总失败用例"
              value={stats.total_failed}
              prefix={<CloseCircleOutlined style={{ color: '#ff4d4f' }} />}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card style={{ borderRadius: 10, borderLeft: '3px solid #1677ff' }} hoverable>
            <Statistic
              title="综合通过率"
              value={passRate}
              suffix="%"
              prefix={<RiseOutlined style={{ color: '#1677ff' }} />}
              valueStyle={{ color: passRate >= 80 ? '#52c41a' : '#ff4d4f' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Charts */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={14}>
          <Card
            title={
              <Space>
                <RiseOutlined style={{ color: '#6366f1' }} />
                <span>通过率趋势</span>
              </Space>
            }
            style={{ borderRadius: 10 }}
            extra={
              <Text style={{ fontSize: 12, color: '#999' }}>
                最近 {recentForChart.length} 次执行
              </Text>
            }
          >
            <ReactECharts option={trendOption} style={{ height: 280 }} />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card
            title={
              <Space>
                <BarChartOutlined style={{ color: '#fa8c16' }} />
                <span>结果分布</span>
              </Space>
            }
            style={{ borderRadius: 10 }}
          >
            <ReactECharts option={pieOption} style={{ height: 280 }} />
          </Card>
        </Col>
      </Row>

      {/* Recent Runs */}
      <Card
        style={{ marginTop: 16, borderRadius: 10 }}
        title={
          <Space>
            <BarChartOutlined style={{ color: '#6366f1' }} />
            <span>最近执行记录</span>
          </Space>
        }
        extra={
          <Text style={{ fontSize: 12, color: '#999' }}>
            共 {stats.recent_runs.length} 条
          </Text>
        }
      >
        <Table
          dataSource={stats.recent_runs}
          columns={columns}
          rowKey="id"
          pagination={false}
          size="middle"
          locale={{ emptyText: '暂无执行记录' }}
        />
      </Card>
    </div>
  );
};

export default TestRuns;
