// 核心类型定义

export type ComponentCategory = 
  | 'basic' 
  | 'chart' 
  | 'device' 
  | 'structure' 
  | 'media' 
  | 'data' 
  | 'advanced';

export interface Position {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Transform {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
}

export interface ComponentStyle {
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  opacity?: number;
  shadow?: {
    color: string;
    blur: number;
    offsetX: number;
    offsetY: number;
  };
}

export interface Animation {
  type: 'fade' | 'slide' | 'scale' | 'rotate' | 'waterwave' | 'particle';
  duration: number;
  delay: number;
  loop: boolean;
  config?: Record<string, any>;
}

export interface DataBinding {
  dataSourceId: string;
  field: string;
  transform?: string;
  refreshInterval?: number;
}

export interface ComponentEvent {
  type: 'click' | 'dblclick' | 'hover' | 'change' | 'timer';
  action: 'navigate' | 'api' | 'update' | 'script';
  config: Record<string, any>;
}

export interface VisualComponent {
  id: string;
  name: string;
  type: string;
  category: ComponentCategory;
  transform: Transform;
  props: Record<string, any>;
  style: ComponentStyle;
  animations: Animation[];
  events: ComponentEvent[];
  dataBinding?: DataBinding;
  locked: boolean;
  visible: boolean;
  children?: VisualComponent[];
}

export interface Page {
  id: string;
  projectId: string;
  name: string;
  slug: string;
  canvasConfig: {
    width: number;
    height: number;
    background: string;
    grid: boolean;
    gridSize: number;
  };
  components: VisualComponent[];
}

export interface Project {
  id: string;
  name: string;
  type: 'configuration' | 'dashboard' | 'screen';
  description?: string;
  canvasWidth: number;
  canvasHeight: number;
  pages: Page[];
  createdAt: Date;
  updatedAt: Date;
}

export interface DataSource {
  id: string;
  name: string;
  type: 'mqtt' | 'http' | 'websocket' | 'mysql' | 'postgresql' | 'redis' | 'modbus';
  config: Record<string, any>;
  credentials?: Record<string, any>;
  status: 'connected' | 'disconnected' | 'error';
}

// 编辑器状态
export interface EditorState {
  project: Project | null;
  currentPage: Page | null;
  selectedComponentIds: string[];
  hoveredComponentId: string | null;
  clipboard: VisualComponent[];
  history: Project[];
  historyIndex: number;
  isDragging: boolean;
  isResizing: boolean;
  showGrid: boolean;
  snapToGrid: boolean;
  gridSize: number;
  zoom: number;
  panOffset: Position;
}

// 组件库项
export interface ComponentLibraryItem {
  type: string;
  name: string;
  category: ComponentCategory;
  icon: string;
  defaultProps: Record<string, any>;
  defaultSize: Size;
  description?: string;
}
