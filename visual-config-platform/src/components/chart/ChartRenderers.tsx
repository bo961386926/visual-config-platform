import React from 'react';
import ReactECharts from 'echarts-for-react';

// 折线图组件
export const LineChartRenderer: React.FC<{
  width: number;
  height: number;
  data: any;
  props: Record<string, any>;
}> = ({ width, height, data, props }) => {
  const option = {
    backgroundColor: 'transparent',
    title: {
      text: props.title || '折线图',
      left: 'center',
      textStyle: { color: '#fff', fontSize: 14 }
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(50,50,50,0.9)',
      borderColor: '#333',
      textStyle: { color: '#fff' }
    },
    grid: {
      left: '10%',
      right: '10%',
      bottom: '15%',
      top: '20%'
    },
    xAxis: {
      type: 'category',
      data: data?.xAxis || ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
      axisLine: { lineStyle: { color: '#555' } },
      axisLabel: { color: '#888' }
    },
    yAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: '#555' } },
      axisLabel: { color: '#888' },
      splitLine: { lineStyle: { color: '#333' } }
    },
    series: [{
      data: data?.series || [120, 200, 150, 80, 70, 110, 130],
      type: 'line',
      smooth: true,
      lineStyle: { color: props.color || '#4a90d9' },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: (props.color || '#4a90d9') + '80' },
            { offset: 1, color: (props.color || '#4a90d9') + '10' }
          ]
        }
      },
      itemStyle: { color: props.color || '#4a90d9' }
    }]
  };

  return <ReactECharts option={option} style={{ width, height }} />;
};

// 柱状图组件
export const BarChartRenderer: React.FC<{
  width: number;
  height: number;
  data: any;
  props: Record<string, any>;
}> = ({ width, height, data, props }) => {
  const option = {
    backgroundColor: 'transparent',
    title: {
      text: props.title || '柱状图',
      left: 'center',
      textStyle: { color: '#fff', fontSize: 14 }
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(50,50,50,0.9)',
      borderColor: '#333',
      textStyle: { color: '#fff' }
    },
    grid: {
      left: '10%',
      right: '10%',
      bottom: '15%',
      top: '20%'
    },
    xAxis: {
      type: 'category',
      data: data?.xAxis || ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
      axisLine: { lineStyle: { color: '#555' } },
      axisLabel: { color: '#888' }
    },
    yAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: '#555' } },
      axisLabel: { color: '#888' },
      splitLine: { lineStyle: { color: '#333' } }
    },
    series: [{
      data: data?.series || [120, 200, 150, 80, 70, 110, 130],
      type: 'bar',
      barWidth: '50%',
      itemStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: props.color || '#4a90d9' },
            { offset: 1, color: (props.color || '#4a90d9') + '80' }
          ]
        },
        borderRadius: [4, 4, 0, 0]
      }
    }]
  };

  return <ReactECharts option={option} style={{ width, height }} />;
};

// 饼图组件
export const PieChartRenderer: React.FC<{
  width: number;
  height: number;
  data: any;
  props: Record<string, any>;
}> = ({ width, height, data, props }) => {
  const option = {
    backgroundColor: 'transparent',
    title: {
      text: props.title || '饼图',
      left: 'center',
      textStyle: { color: '#fff', fontSize: 14 }
    },
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(50,50,50,0.9)',
      borderColor: '#333',
      textStyle: { color: '#fff' }
    },
    legend: {
      orient: 'vertical',
      right: 10,
      top: 'center',
      textStyle: { color: '#888' }
    },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      center: ['40%', '50%'],
      avoidLabelOverlap: false,
      label: {
        show: false,
        position: 'center'
      },
      emphasis: {
        label: {
          show: true,
          fontSize: 16,
          fontWeight: 'bold',
          color: '#fff'
        }
      },
      labelLine: { show: false },
      data: data?.series || [
        { value: 1048, name: '搜索引擎' },
        { value: 735, name: '直接访问' },
        { value: 580, name: '邮件营销' },
        { value: 484, name: '联盟广告' },
        { value: 300, name: '视频广告' }
      ],
      itemStyle: {
        color: (params: any) => {
          const colors = ['#4a90d9', '#50c878', '#ff6b6b', '#ffd93d', '#6c5ce7', '#00cec9'];
          return colors[params.dataIndex % colors.length];
        }
      }
    }]
  };

  return <ReactECharts option={option} style={{ width, height }} />;
};

// 仪表盘组件
export const GaugeRenderer: React.FC<{
  width: number;
  height: number;
  data: any;
  props: Record<string, any>;
}> = ({ width, height, data, props }) => {
  const value = data?.value ?? props.value ?? 50;
  const min = props.min ?? 0;
  const max = props.max ?? 100;
  
  const getColor = () => {
    const percent = ((value - min) / (max - min)) * 100;
    if (percent > 80) return '#ff4444';
    if (percent > 60) return '#ffaa00';
    return '#00ff88';
  };

  const option = {
    backgroundColor: 'transparent',
    series: [{
      type: 'gauge',
      startAngle: 200,
      endAngle: -20,
      min: min,
      max: max,
      splitNumber: 10,
      itemStyle: { color: getColor() },
      progress: {
        show: true,
        width: 20
      },
      pointer: {
        show: false
      },
      axisLine: {
        lineStyle: {
          width: 20,
          color: [[1, '#333']]
        }
      },
      axisTick: { show: false },
      splitLine: {
        length: 10,
        lineStyle: { color: '#555', width: 2 }
      },
      axisLabel: {
        distance: 25,
        color: '#888',
        fontSize: 12
      },
      anchor: { show: false },
      title: {
        show: true,
        offsetCenter: [0, '30%'],
        fontSize: 14,
        color: '#fff'
      },
      detail: {
        valueAnimation: true,
        fontSize: 36,
        offsetCenter: [0, '0%'],
        formatter: `{value}${props.unit || ''}`,
        color: '#fff'
      },
      data: [{
        value: value,
        name: props.title || ''
      }]
    }]
  };

  return <ReactECharts option={option} style={{ width, height }} />;
};

// 地图组件
export const MapRenderer: React.FC<{
  width: number;
  height: number;
  data: any;
  props: Record<string, any>;
}> = ({ width, height, data, props }) => {
  const option = {
    backgroundColor: '#1a1a2e',
    title: {
      text: props.title || '地图',
      left: 'center',
      textStyle: { color: '#fff', fontSize: 14 }
    },
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(50,50,50,0.9)',
      borderColor: '#333',
      textStyle: { color: '#fff' }
    },
    visualMap: {
      min: 0,
      max: 100,
      left: 'left',
      top: 'bottom',
      text: ['高', '低'],
      textStyle: { color: '#888' },
      calculable: true,
      inRange: {
        color: ['#4a90d9', '#50c878', '#ffaa00']
      }
    },
    series: [{
      name: '数据',
      type: 'map',
      map: 'china',
      roam: true,
      label: {
        show: true,
        color: '#fff'
      },
      emphasis: {
        label: { color: '#fff' },
        itemStyle: { areaColor: '#4a90d9' }
      },
      itemStyle: {
        areaColor: '#333',
        borderColor: '#555'
      },
      data: data?.series || [
        { name: '北京', value: 80 },
        { name: '上海', value: 75 },
        { name: '广东', value: 90 },
        { name: '浙江', value: 65 },
        { name: '江苏', value: 70 }
      ]
    }]
  };

  return <ReactECharts option={option} style={{ width, height }} />;
};

export default {
  LineChartRenderer,
  BarChartRenderer,
  PieChartRenderer,
  GaugeRenderer,
  MapRenderer
};
