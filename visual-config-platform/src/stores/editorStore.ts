import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import type { 
  Project, 
  Page, 
  VisualComponent, 
  EditorState,
  Position,
  ComponentLibraryItem,
  DataSource 
} from '../types';
import { dataSourceService } from '../services/dataSource';

interface DataBindingConfig {
  componentId: string;
  dataSourceId: string;
  field: string;
  refreshInterval: number;
  transform?: string;
}

interface EditorStore extends EditorState {
  // 项目操作
  createProject: (name: string, type: Project['type']) => void;
  loadProject: (project: Project) => void;
  updateProject: (updates: Partial<Project>) => void;
  
  // 页面操作
  createPage: (name: string) => void;
  setCurrentPage: (pageId: string) => void;
  deletePage: (pageId: string) => void;
  
  // 组件操作
  addComponent: (component: Partial<VisualComponent>) => void;
  updateComponent: (id: string, updates: Partial<VisualComponent>) => void;
  deleteComponent: (id: string) => void;
  moveComponent: (id: string, position: Position) => void;
  resizeComponent: (id: string, width: number, height: number) => void;
  
  // 选择操作
  selectComponent: (id: string, multi?: boolean) => void;
  clearSelection: () => void;
  
  // 剪贴板
  copyComponents: () => void;
  pasteComponents: () => void;
  
  // 撤销/重做
  undo: () => void;
  redo: () => void;
  
  // 视图操作
  setZoom: (zoom: number) => void;
  setPanOffset: (offset: Position) => void;
  toggleGrid: () => void;
  toggleSnapToGrid: () => void;
  
  // 历史记录
  saveHistory: () => void;

  // 数据绑定
  dataBindings: Map<string, DataBindingConfig>;
  componentData: Map<string, any>;
  addDataBinding: (binding: DataBindingConfig) => void;
  removeDataBinding: (componentId: string) => void;
  updateComponentData: (componentId: string, data: any) => void;
  startDataPolling: (componentId: string) => void;
  stopDataPolling: (componentId: string) => void;
}

const defaultCanvasConfig = {
  width: 1920,
  height: 1080,
  background: '#1a1a2e',
  grid: true,
  gridSize: 20
};

export const useEditorStore = create<EditorStore>((set, get) => ({
  // 初始状态
  project: null,
  currentPage: null,
  selectedComponentIds: [],
  hoveredComponentId: null,
  clipboard: [],
  history: [],
  historyIndex: -1,
  isDragging: false,
  isResizing: false,
  showGrid: true,
  snapToGrid: true,
  gridSize: 20,
  zoom: 1,
  panOffset: { x: 0, y: 0 },
  
  // 数据绑定
  dataBindings: new Map(),
  componentData: new Map(),
  
  // 项目操作
  createProject: (name, type) => {
    const project: Project = {
      id: uuidv4(),
      name,
      type,
      canvasWidth: 1920,
      canvasHeight: 1080,
      pages: [{
        id: uuidv4(),
        projectId: '',
        name: '首页',
        slug: 'home',
        canvasConfig: defaultCanvasConfig,
        components: []
      }],
      createdAt: new Date(),
      updatedAt: new Date()
    };
    project.pages[0].projectId = project.id;
    set({ 
      project, 
      currentPage: project.pages[0],
      history: [JSON.parse(JSON.stringify(project))],
      historyIndex: 0
    });
  },
  
  loadProject: (project) => {
    set({ 
      project, 
      currentPage: project.pages[0] || null,
      history: [JSON.parse(JSON.stringify(project))],
      historyIndex: 0
    });
  },
  
  updateProject: (updates) => {
    set(state => ({
      project: state.project ? { ...state.project, ...updates } : null
    }));
  },
  
  // 页面操作
  createPage: (name) => {
    const { project } = get();
    if (!project) return;
    
    const newPage: Page = {
      id: uuidv4(),
      projectId: project.id,
      name,
      slug: name.toLowerCase().replace(/\s+/g, '-'),
      canvasConfig: { ...defaultCanvasConfig },
      components: []
    };
    
    const updatedProject = {
      ...project,
      pages: [...project.pages, newPage]
    };
    
    set({ 
      project: updatedProject,
      currentPage: newPage 
    });
    get().saveHistory();
  },
  
  setCurrentPage: (pageId) => {
    const { project } = get();
    if (!project) return;
    
    const page = project.pages.find(p => p.id === pageId);
    if (page) {
      set({ currentPage: page, selectedComponentIds: [] });
    }
  },
  
  deletePage: (pageId) => {
    const { project, currentPage } = get();
    if (!project || project.pages.length <= 1) return;
    
    const updatedProject = {
      ...project,
      pages: project.pages.filter(p => p.id !== pageId)
    };
    
    set({ 
      project: updatedProject,
      currentPage: currentPage?.id === pageId ? updatedProject.pages[0] : currentPage
    });
    get().saveHistory();
  },
  
  // 组件操作
  addComponent: (component) => {
    const { currentPage, project } = get();
    if (!currentPage || !project) return;
    
    const newComponent: VisualComponent = {
      id: uuidv4(),
      name: component.name || '新组件',
      type: component.type || 'rect',
      category: component.category || 'basic',
      transform: {
        x: component.transform?.x || 100,
        y: component.transform?.y || 100,
        width: component.transform?.width || 100,
        height: component.transform?.height || 100,
        rotation: component.transform?.rotation || 0,
        zIndex: currentPage.components.length
      },
      props: component.props || {},
      style: component.style || { backgroundColor: '#4a90d9' },
      animations: [],
      events: [],
      locked: false,
      visible: true,
      children: []
    };
    
    const updatedPage = {
      ...currentPage,
      components: [...currentPage.components, newComponent]
    };
    
    const updatedProject = {
      ...project,
      pages: project.pages.map(p => p.id === currentPage.id ? updatedPage : p)
    };
    
    set({ 
      project: updatedProject,
      currentPage: updatedPage,
      selectedComponentIds: [newComponent.id]
    });
    get().saveHistory();
  },
  
  updateComponent: (id, updates) => {
    const { currentPage, project } = get();
    if (!currentPage || !project) return;
    
    const updatedPage = {
      ...currentPage,
      components: currentPage.components.map(c => 
        c.id === id ? { ...c, ...updates } : c
      )
    };
    
    set({
      project: {
        ...project,
        pages: project.pages.map(p => p.id === currentPage.id ? updatedPage : p)
      },
      currentPage: updatedPage
    });
  },
  
  deleteComponent: (id) => {
    const { currentPage, project, selectedComponentIds } = get();
    if (!currentPage || !project) return;
    
    // 同时删除数据绑定
    get().removeDataBinding(id);
    
    const updatedPage = {
      ...currentPage,
      components: currentPage.components.filter(c => c.id !== id)
    };
    
    set({
      project: {
        ...project,
        pages: project.pages.map(p => p.id === currentPage.id ? updatedPage : p)
      },
      currentPage: updatedPage,
      selectedComponentIds: selectedComponentIds.filter(sid => sid !== id)
    });
    get().saveHistory();
  },
  
  moveComponent: (id, position) => {
    const { currentPage, project, snapToGrid, gridSize } = get();
    if (!currentPage || !project) return;
    
    const snappedPosition = snapToGrid 
      ? { 
          x: Math.round(position.x / gridSize) * gridSize,
          y: Math.round(position.y / gridSize) * gridSize
        }
      : position;
    
    const updatedPage = {
      ...currentPage,
      components: currentPage.components.map(c => 
        c.id === id 
          ? { ...c, transform: { ...c.transform, ...snappedPosition } }
          : c
      )
    };
    
    set({
      project: {
        ...project,
        pages: project.pages.map(p => p.id === currentPage.id ? updatedPage : p)
      },
      currentPage: updatedPage
    });
  },
  
  resizeComponent: (id, width, height) => {
    const { currentPage, project } = get();
    if (!currentPage || !project) return;
    
    const updatedPage = {
      ...currentPage,
      components: currentPage.components.map(c => 
        c.id === id 
          ? { ...c, transform: { ...c.transform, width, height } }
          : c
      )
    };
    
    set({
      project: {
        ...project,
        pages: project.pages.map(p => p.id === currentPage.id ? updatedPage : p)
      },
      currentPage: updatedPage
    });
  },
  
  // 选择操作
  selectComponent: (id, multi = false) => {
    const { selectedComponentIds } = get();
    if (multi) {
      set({
        selectedComponentIds: selectedComponentIds.includes(id)
          ? selectedComponentIds.filter(sid => sid !== id)
          : [...selectedComponentIds, id]
      });
    } else {
      set({ selectedComponentIds: [id] });
    }
  },
  
  clearSelection: () => {
    set({ selectedComponentIds: [] });
  },
  
  // 剪贴板
  copyComponents: () => {
    const { currentPage, selectedComponentIds } = get();
    if (!currentPage) return;
    
    const components = currentPage.components.filter(c => 
      selectedComponentIds.includes(c.id)
    );
    set({ clipboard: JSON.parse(JSON.stringify(components)) });
  },
  
  pasteComponents: () => {
    const { currentPage, project, clipboard } = get();
    if (!currentPage || !project || clipboard.length === 0) return;
    
    const newComponents = clipboard.map(c => ({
      ...c,
      id: uuidv4(),
      transform: {
        ...c.transform,
        x: c.transform.x + 20,
        y: c.transform.y + 20
      }
    }));
    
    const updatedPage = {
      ...currentPage,
      components: [...currentPage.components, ...newComponents]
    };
    
    set({
      project: {
        ...project,
        pages: project.pages.map(p => p.id === currentPage.id ? updatedPage : p)
      },
      currentPage: updatedPage,
      selectedComponentIds: newComponents.map(c => c.id)
    });
    get().saveHistory();
  },
  
  // 撤销/重做
  undo: () => {
    const { history, historyIndex } = get();
    if (historyIndex > 0) {
      const prevProject = history[historyIndex - 1];
      set({
        project: prevProject,
        currentPage: prevProject.pages[0],
        historyIndex: historyIndex - 1
      });
    }
  },
  
  redo: () => {
    const { history, historyIndex } = get();
    if (historyIndex < history.length - 1) {
      const nextProject = history[historyIndex + 1];
      set({
        project: nextProject,
        currentPage: nextProject.pages[0],
        historyIndex: historyIndex + 1
      });
    }
  },
  
  // 视图操作
  setZoom: (zoom) => {
    set({ zoom: Math.max(0.1, Math.min(3, zoom)) });
  },
  
  setPanOffset: (offset) => {
    set({ panOffset: offset });
  },
  
  toggleGrid: () => {
    set(state => ({ showGrid: !state.showGrid }));
  },
  
  toggleSnapToGrid: () => {
    set(state => ({ snapToGrid: !state.snapToGrid }));
  },
  
  // 历史记录
  saveHistory: () => {
    const { project, history, historyIndex } = get();
    if (!project) return;
    
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(JSON.parse(JSON.stringify(project)));
    
    if (newHistory.length > 50) {
      newHistory.shift();
    }
    
    set({ 
      history: newHistory,
      historyIndex: newHistory.length - 1
    });
  },

  // 数据绑定实现
  addDataBinding: (binding) => {
    const { dataBindings } = get();
    const newBindings = new Map(dataBindings);
    newBindings.set(binding.componentId, binding);
    set({ dataBindings: newBindings });
    
    // 启动数据轮询
    get().startDataPolling(binding.componentId);
  },

  removeDataBinding: (componentId) => {
    const { dataBindings } = get();
    const newBindings = new Map(dataBindings);
    newBindings.delete(componentId);
    set({ dataBindings: newBindings });
    
    // 停止数据轮询
    get().stopDataPolling(componentId);
  },

  updateComponentData: (componentId, data) => {
    const { componentData } = get();
    const newData = new Map(componentData);
    newData.set(componentId, data);
    set({ componentData: newData });
  },

  startDataPolling: (componentId) => {
    const { dataBindings, updateComponentData } = get();
    const binding = dataBindings.get(componentId);
    if (!binding || binding.refreshInterval <= 0) return;

    const poll = async () => {
      try {
        const source = dataSourceService.getSource(binding.dataSourceId);
        if (!source || source.status !== 'connected') return;

        const data = await dataSourceService.query(binding.dataSourceId, {
          field: binding.field
        });
        
        updateComponentData(componentId, data);
      } catch (error) {
        console.error('Data polling error:', error);
      }
    };

    // 立即执行一次
    poll();

    // 设置定时器
    const timerId = setInterval(poll, binding.refreshInterval);
    
    // 存储定时器引用（需要在组件卸载时清理）
    (window as any).__dataPollTimers = (window as any).__dataPollTimers || new Map();
    (window as any).__dataPollTimers.set(componentId, timerId);
  },

  stopDataPolling: (componentId) => {
    const timers = (window as any).__dataPollTimers;
    if (timers) {
      const timerId = timers.get(componentId);
      if (timerId) {
        clearInterval(timerId);
        timers.delete(componentId);
      }
    }
  }
}));

// 组件库定义
export const componentLibrary: ComponentLibraryItem[] = [
  // 基础组件
  { type: 'rect', name: '矩形', category: 'basic', icon: '⬜', defaultSize: { width: 100, height: 100 }, defaultProps: {}, description: '矩形形状' },
  { type: 'circle', name: '圆形', category: 'basic', icon: '⭕', defaultSize: { width: 100, height: 100 }, defaultProps: {}, description: '圆形形状' },
  { type: 'text', name: '文本', category: 'basic', icon: '📝', defaultSize: { width: 100, height: 40 }, defaultProps: { text: '文本内容', fontSize: 16 }, description: '文本标签' },
  { type: 'image', name: '图片', category: 'basic', icon: '🖼️', defaultSize: { width: 200, height: 150 }, defaultProps: { src: '' }, description: '图片组件' },
  { type: 'button', name: '按钮', category: 'basic', icon: '🔘', defaultSize: { width: 100, height: 40 }, defaultProps: { text: '按钮', type: 'primary' }, description: '交互按钮' },
  { type: 'input', name: '输入框', category: 'basic', icon: '✏️', defaultSize: { width: 200, height: 40 }, defaultProps: { placeholder: '请输入...' }, description: '文本输入' },
  
  // 图表组件
  { type: 'lineChart', name: '折线图', category: 'chart', icon: '📈', defaultSize: { width: 400, height: 300 }, defaultProps: { title: '折线图' }, description: '折线趋势图' },
  { type: 'barChart', name: '柱状图', category: 'chart', icon: '📊', defaultSize: { width: 400, height: 300 }, defaultProps: { title: '柱状图' }, description: '柱状对比图' },
  { type: 'pieChart', name: '饼图', category: 'chart', icon: '🥧', defaultSize: { width: 300, height: 300 }, defaultProps: { title: '饼图' }, description: '占比分布图' },
  { type: 'gauge', name: '仪表盘', category: 'chart', icon: '🎯', defaultSize: { width: 200, height: 200 }, defaultProps: { title: '仪表', value: 50, min: 0, max: 100 }, description: '数值仪表盘' },
  { type: 'map', name: '地图', category: 'chart', icon: '🗺️', defaultSize: { width: 500, height: 400 }, defaultProps: { title: '地图' }, description: 'GIS地图' },
  
  // 设备组件
  { type: 'pump', name: '水泵', category: 'device', icon: '🔧', defaultSize: { width: 60, height: 80 }, defaultProps: { status: 'running' }, description: '水泵设备' },
  { type: 'valve', name: '阀门', category: 'device', icon: '🔵', defaultSize: { width: 40, height: 40 }, defaultProps: { status: 'open' }, description: '阀门设备' },
  { type: 'motor', name: '电机', category: 'device', icon: '⚙️', defaultSize: { width: 60, height: 60 }, defaultProps: { status: 'running' }, description: '电机设备' },
  { type: 'tank', name: '储罐', category: 'device', icon: '🛢️', defaultSize: { width: 80, height: 120 }, defaultProps: { level: 80 }, description: '储罐设备' },
  { type: 'sensor', name: '传感器', category: 'device', icon: '📡', defaultSize: { width: 40, height: 40 }, defaultProps: { value: 25, unit: '°C' }, description: '传感器' },
  
  // 数据组件
  { type: 'table', name: '表格', category: 'data', icon: '📋', defaultSize: { width: 400, height: 300 }, defaultProps: { columns: [], data: [] }, description: '数据表格' },
  { type: 'statistic', name: '统计数值', category: 'data', icon: '🔢', defaultSize: { width: 150, height: 80 }, defaultProps: { title: '数值', value: 0, unit: '' }, description: '关键数值展示' },
  { type: 'list', name: '列表', category: 'data', icon: '📜', defaultSize: { width: 300, height: 400 }, defaultProps: { items: [] }, description: '数据列表' },
  
  // 高级组件
  { type: 'iframe', name: '外部页面', category: 'advanced', icon: '🔗', defaultSize: { width: 400, height: 300 }, defaultProps: { src: '' }, description: '嵌入外部网页' },
  { type: 'video', name: '视频', category: 'advanced', icon: '🎬', defaultSize: { width: 400, height: 300 }, defaultProps: { src: '' }, description: '视频播放' },
];
