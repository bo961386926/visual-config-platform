import React from 'react';
import { useEditorStore, componentLibrary } from '../../stores/editorStore';
import { Stage, Layer, Rect, Circle, Text, Group, Line, Image as KonvaImage } from 'react-konva';
import { LineChartRenderer, BarChartRenderer, PieChartRenderer, GaugeRenderer, MapRenderer } from '../chart/ChartRenderers';
import type { VisualComponent } from '../../types';

// 组件渲染器
const ComponentRenderer: React.FC<{ component: VisualComponent; isSelected: boolean; onSelect: () => void; onDragEnd: (x: number, y: number) => void }> = ({
  component,
  isSelected,
  onSelect,
  onDragEnd
}) => {
  const { transform, style, props, type, name } = component;
  const { componentData, dataBindings } = useEditorStore();
  
  // 获取绑定数据
  const binding = dataBindings.get(component.id);
  const boundData = componentData.get(component.id);
  
  const commonProps = {
    x: transform.x,
    y: transform.y,
    width: transform.width,
    height: transform.height,
    rotation: transform.rotation,
    draggable: !component.locked,
    onClick: onSelect,
    onTap: onSelect,
    onDragEnd: (e: any) => {
      onDragEnd(e.target.x(), e.target.y());
    }
  };
  
  const selectionStroke = isSelected ? '#00a0ff' : 'transparent';
  const selectionStrokeWidth = isSelected ? 2 : 0;
  
  // 图表组件使用 ECharts 渲染
  if (type === 'lineChart') {
    return (
      <Group {...commonProps}>
        <Rect
          fill='#1a1a2e'
          cornerRadius={8}
          stroke={selectionStroke}
          strokeWidth={selectionStrokeWidth}
        />
        <LineChartRenderer
          width={transform.width}
          height={transform.height}
          data={boundData || props.data || {}}
          props={props}
        />
      </Group>
    );
  }
  
  if (type === 'barChart') {
    return (
      <Group {...commonProps}>
        <Rect
          fill='#1a1a2e'
          cornerRadius={8}
          stroke={selectionStroke}
          strokeWidth={selectionStrokeWidth}
        />
        <BarChartRenderer
          width={transform.width}
          height={transform.height}
          data={boundData || props.data || {}}
          props={props}
        />
      </Group>
    );
  }
  
  if (type === 'pieChart') {
    return (
      <Group {...commonProps}>
        <Rect
          fill='#1a1a2e'
          cornerRadius={8}
          stroke={selectionStroke}
          strokeWidth={selectionStrokeWidth}
        />
        <PieChartRenderer
          width={transform.width}
          height={transform.height}
          data={boundData || props.data || {}}
          props={props}
        />
      </Group>
    );
  }
  
  if (type === 'gauge') {
    return (
      <Group {...commonProps}>
        <Rect
          fill='#1a1a2e'
          cornerRadius={8}
          stroke={selectionStroke}
          strokeWidth={selectionStrokeWidth}
        />
        <GaugeRenderer
          width={transform.width}
          height={transform.height}
          data={boundData || { value: props.value }}
          props={props}
        />
      </Group>
    );
  }
  
  if (type === 'map') {
    return (
      <Group {...commonProps}>
        <Rect
          fill='#1a1a2e'
          cornerRadius={8}
          stroke={selectionStroke}
          strokeWidth={selectionStrokeWidth}
        />
        <MapRenderer
          width={transform.width}
          height={transform.height}
          data={boundData || props.data || {}}
          props={props}
        />
      </Group>
    );
  }
  
  switch (type) {
    case 'rect':
      return (
        <Group>
          <Rect
            {...commonProps}
            fill={style.backgroundColor || '#4a90d9'}
            cornerRadius={style.borderRadius || 0}
            opacity={style.opacity || 1}
            stroke={selectionStroke}
            strokeWidth={selectionStrokeWidth}
          />
        </Group>
      );
      
    case 'circle':
      return (
        <Circle
          {...commonProps}
          fill={style.backgroundColor || '#4a90d9'}
          opacity={style.opacity || 1}
          stroke={selectionStroke}
          strokeWidth={selectionStrokeWidth}
        />
      );
      
    case 'text':
      return (
        <Group>
          <Text
            {...commonProps}
            text={props.text || name}
            fontSize={props.fontSize || 16}
            fill={style.backgroundColor || '#ffffff'}
            align={props.align || 'left'}
            verticalAlign={props.verticalAlign || 'top'}
          />
          {isSelected && (
            <Rect
              x={transform.x - 2}
              y={transform.y - 2}
              width={transform.width + 4}
              height={transform.height + 4}
              stroke={selectionStroke}
              strokeWidth={selectionStrokeWidth}
              cornerRadius={4}
            />
          )}
        </Group>
      );
      
    case 'statistic':
      return (
        <Group>
          <Rect
            {...commonProps}
            fill={style.backgroundColor || '#1a1a2e'}
            cornerRadius={8}
            stroke={selectionStroke}
            strokeWidth={selectionStrokeWidth}
          />
          <Text
            x={transform.x + 10}
            y={transform.y + 10}
            text={props.title || '数值'}
            fontSize={14}
            fill='#888888'
          />
          <Text
            x={transform.x + 10}
            y={transform.y + 35}
            text={`${boundData?.value ?? props.value ?? 0}${props.unit || ''}`}
            fontSize={28}
            fill={props.color || '#00ff88'}
            fontStyle='bold'
          />
          {/* 数据绑定指示器 */}
          {binding && (
            <Circle
              x={transform.x + transform.width - 15}
              y={transform.y + 15}
              radius={6}
              fill='#00ff88'
            />
          )}
        </Group>
      );
      
    case 'gauge':
      // 已移至 ECharts 渲染
      return null;
      
    case 'pump':
      return (
        <Group {...commonProps}>
          <Rect
            x={0}
            y={transform.height * 0.3}
            width={transform.width * 0.4}
            height={transform.height * 0.4}
            fill={props.status === 'running' ? '#00ff88' : '#666666'}
            cornerRadius={4}
          />
          <Rect
            x={transform.width * 0.3}
            y={0}
            width={transform.width * 0.5}
            height={transform.height}
            fill='#4a90d9'
            cornerRadius={4}
          />
          {isSelected && (
            <Rect
              x={-2}
              y={-2}
              width={transform.width + 4}
              height={transform.height + 4}
              stroke={selectionStroke}
              strokeWidth={2}
              cornerRadius={4}
            />
          )}
          {/* 数据绑定指示器 */}
          {binding && (
            <Circle
              x={transform.width - 8}
              y={8}
              radius={6}
              fill='#00ff88'
            />
          )}
        </Group>
      );
      
    case 'tank':
      return (
        <Group {...commonProps}>
          <Rect
            x={10}
            y={transform.height * 0.15}
            width={transform.width - 20}
            height={transform.height * 0.85}
            fill='#4a90d9'
            cornerRadius={[0, 0, 20, 20]}
          />
          <Rect
            x={12}
            y={transform.height * (0.15 + 0.85 * (1 - (props.level || 80) / 100))}
            width={transform.width - 24}
            height={transform.height * 0.85 * ((props.level || 80) / 100)}
            fill={props.level > 80 ? '#ff4444' : props.level > 30 ? '#00ff88' : '#ffaa00'}
            cornerRadius={[0, 0, 18, 18]}
          />
          <Text
            x={10}
            y={5}
            text={`${props.level || 80}%`}
            fontSize={14}
            fill='#ffffff'
          />
          {isSelected && (
            <Rect
              x={-2}
              y={-2}
              width={transform.width + 4}
              height={transform.height + 4}
              stroke={selectionStroke}
              strokeWidth={2}
              cornerRadius={4}
            />
          )}
          {/* 数据绑定指示器 */}
          {binding && (
            <Circle
              x={transform.width - 8}
              y={8}
              radius={6}
              fill='#00ff88'
            />
          )}
        </Group>
      );
      
    case 'sensor':
      const sensorValue = boundData?.value ?? props.value ?? 25;
      return (
        <Group {...commonProps}>
          <Circle
            radius={Math.min(transform.width, transform.height) / 2}
            fill='#1a1a2e'
            stroke={style.backgroundColor || '#4a90d9'}
            strokeWidth={3}
          />
          <Text
            x={-15}
            y={-8}
            text={`${sensorValue}`}
            fontSize={16}
            fill='#fff'
            fontStyle='bold'
          />
          <Text
            x={-10}
            y={10}
            text={props.unit || '°C'}
            fontSize={10}
            fill='#888'
          />
          {isSelected && (
            <Rect
              x={-transform.width/2 - 2}
              y={-transform.height/2 - 2}
              width={transform.width + 4}
              height={transform.height + 4}
              stroke={selectionStroke}
              strokeWidth={2}
              cornerRadius={4}
            />
          )}
          {/* 数据绑定指示器 */}
          {binding && (
            <Circle
              x={transform.width/2 - 8}
              y={-transform.height/2 + 8}
              radius={6}
              fill='#00ff88'
            />
          )}
        </Group>
      );
      
    case 'valve':
      return (
        <Group {...commonProps}>
          <Circle
            radius={Math.min(transform.width, transform.height) / 2}
            fill={props.status === 'open' ? '#00ff88' : '#ff4444'}
            stroke='#444'
            strokeWidth={2}
          />
          <Text
            x={-15}
            y={-8}
            text={props.status === 'open' ? '开' : '关'}
            fontSize={14}
            fill='#fff'
          />
          {isSelected && (
            <Rect
              x={-transform.width/2 - 2}
              y={-transform.height/2 - 2}
              width={transform.width + 4}
              height={transform.height + 4}
              stroke={selectionStroke}
              strokeWidth={2}
              cornerRadius={4}
            />
          )}
        </Group>
      );
      
    case 'motor':
      return (
        <Group {...commonProps}>
          <Circle
            radius={Math.min(transform.width, transform.height) / 2}
            fill='#4a90d9'
            stroke={props.status === 'running' ? '#00ff88' : '#666'}
            strokeWidth={3}
          />
          {props.status === 'running' && (
            <Circle
              radius={Math.min(transform.width, transform.height) / 2 - 8}
              stroke='#00ff8840'
              strokeWidth={4}
              dash={[5, 5]}
            />
          )}
          <Text
            x={-15}
            y={-8}
            text={props.status === 'running' ? '运行' : '停止'}
            fontSize={12}
            fill='#fff'
          />
          {isSelected && (
            <Rect
              x={-transform.width/2 - 2}
              y={-transform.height/2 - 2}
              width={transform.width + 4}
              height={transform.height + 4}
              stroke={selectionStroke}
              strokeWidth={2}
              cornerRadius={4}
            />
          )}
        </Group>
      );
      
    case 'button':
      return (
        <Group {...commonProps}>
          <Rect
            fill={props.type === 'primary' ? '#4a90d9' : '#444'}
            cornerRadius={6}
            stroke={selectionStroke}
            strokeWidth={selectionStrokeWidth}
          />
          <Text
            x={transform.width / 2 - 30}
            y={transform.height / 2 - 8}
            text={props.text || '按钮'}
            fontSize={14}
            fill='#fff'
          />
        </Group>
      );
      
    case 'table':
      return (
        <Group {...commonProps}>
          <Rect
            fill='#1a1a2e'
            cornerRadius={8}
            stroke={selectionStroke}
            strokeWidth={selectionStrokeWidth}
          />
          <Text
            x={10}
            y={10}
            text={props.title || '数据表格'}
            fontSize={14}
            fill='#fff'
          />
          <Text
            x={transform.width / 2 - 50}
            y={transform.height / 2}
            text={'📋 表格组件'}
            fontSize={16}
            fill='#666'
          />
        </Group>
      );
      
    case 'list':
      return (
        <Group {...commonProps}>
          <Rect
            fill='#1a1a2e'
            cornerRadius={8}
            stroke={selectionStroke}
            strokeWidth={selectionStrokeWidth}
          />
          <Text
            x={10}
            y={10}
            text={props.title || '列表'}
            fontSize={14}
            fill='#fff'
          />
          <Text
            x={transform.width / 2 - 40}
            y={transform.height / 2}
            text={'📜 列表组件'}
            fontSize={16}
            fill='#666'
          />
        </Group>
      );
      
    case 'iframe':
      return (
        <Group {...commonProps}>
          <Rect
            fill='#1a1a2e'
            cornerRadius={8}
            stroke={selectionStroke}
            strokeWidth={selectionStrokeWidth}
          />
          <Text
            x={10}
            y={10}
            text={`🔗 ${props.src || '外部页面'}`}
            fontSize={12}
            fill='#888'
          />
          <Text
            x={transform.width / 2 - 50}
            y={transform.height / 2}
            text={'🌐 iframe'}
            fontSize={16}
            fill='#666'
          />
        </Group>
      );
      
    case 'video':
      return (
        <Group {...commonProps}>
          <Rect
            fill='#000'
            cornerRadius={8}
            stroke={selectionStroke}
            strokeWidth={selectionStrokeWidth}
          />
          <Text
            x={transform.width / 2 - 30}
            y={transform.height / 2 - 10}
            text={'🎬'}
            fontSize={32}
          />
          <Text
            x={transform.width / 2 - 40}
            y={transform.height / 2 + 30}
            text={'视频组件'}
            fontSize={12}
            fill='#666'
          />
        </Group>
      );
      
    default:
      return (
        <Rect
          {...commonProps}
          fill={style.backgroundColor || '#4a90d9'}
          stroke={selectionStroke}
          strokeWidth={selectionStrokeWidth}
        />
      );
  }
};

// 画布网格
const GridLayer: React.FC<{ width: number; height: number; gridSize: number; visible: boolean }> = ({
  width,
  height,
  gridSize,
  visible
}) => {
  if (!visible) return null;
  
  const lines = [];
  for (let i = 0; i <= width / gridSize; i++) {
    lines.push(
      <Line
        key={`v-${i}`}
        points={[i * gridSize, 0, i * gridSize, height]}
        stroke='#333333'
        strokeWidth={0.5}
        dash={[2, 4]}
      />
    );
  }
  for (let i = 0; i <= height / gridSize; i++) {
    lines.push(
      <Line
        key={`h-${i}`}
        points={[0, i * gridSize, width, i * gridSize]}
        stroke='#333333'
        strokeWidth={0.5}
        dash={[2, 4]}
      />
    );
  }
  
  return <>{lines}</>;
};

// 画布组件
export const Canvas: React.FC = () => {
  const { 
    currentPage, 
    selectedComponentIds, 
    selectComponent, 
    clearSelection,
    moveComponent,
    showGrid,
    gridSize,
    zoom,
    panOffset
  } = useEditorStore();
  
  if (!currentPage) {
    return (
      <div style={{ 
        flex: 1, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        color: '#888',
        fontSize: 18
      }}>
        请先创建或选择一个项目
      </div>
    );
  }
  
  const { width, height, background } = currentPage.canvasConfig;
  
  return (
    <div 
      style={{ 
        flex: 1, 
        background: '#0d0d1a',
        overflow: 'auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          clearSelection();
        }
      }}
    >
      <div style={{
        transform: `scale(${zoom})`,
        transformOrigin: 'center center',
        boxShadow: '0 0 50px rgba(0,0,0,0.5)'
      }}>
        <Stage
          width={width}
          height={height}
          style={{ background }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              clearSelection();
            }
          }}
        >
          <Layer>
            {/* 背景 */}
            <Rect
              x={0}
              y={0}
              width={width}
              height={height}
              fill={background}
            />
            
            {/* 网格 */}
            <GridLayer 
              width={width} 
              height={height} 
              gridSize={gridSize} 
              visible={showGrid} 
            />
            
            {/* 组件 */}
            {currentPage.components
              .sort((a, b) => a.transform.zIndex - b.transform.zIndex)
              .map((component) => (
                <ComponentRenderer
                  key={component.id}
                  component={component}
                  isSelected={selectedComponentIds.includes(component.id)}
                  onSelect={() => selectComponent(component.id)}
                  onDragEnd={(x, y) => moveComponent(component.id, { x, y })}
                />
              ))}
          </Layer>
        </Stage>
      </div>
    </div>
  );
};

export default Canvas;
