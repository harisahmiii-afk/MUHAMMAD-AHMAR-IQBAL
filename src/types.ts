
export enum SystemActionType {
  MANAGE_FILES = 'MANAGE_FILES',
  OFFICE_EXCEL = 'OFFICE_EXCEL',
  OFFICE_PPT = 'OFFICE_PPT',
  BROWSER_OP = 'BROWSER_OP',
  MESSAGING = 'MESSAGING',
  SYSTEM_CMD = 'SYSTEM_CMD',
  SCHEDULE_TASK = 'SCHEDULE_TASK',
  UI_SCROLL = 'UI_SCROLL',
  MEDIA_ACCESS = 'MEDIA_ACCESS',
  SETTINGS_TOGGLE = 'SETTINGS_TOGGLE',
  MEDIA_CONTROL = 'MEDIA_CONTROL',
  THEME_CHANGE = 'THEME_CHANGE',
  FS_SYNC = 'FS_SYNC',
  UNKNOWN = 'UNKNOWN'
}

export type SyncDirection = 'ONE_WAY_UPLOAD' | 'ONE_WAY_DOWNLOAD' | 'TWO_WAY';

export interface ScheduledTask {
  id: string;
  command: string;
  time: string;
  status: 'PENDING' | 'EXECUTED' | 'FAILED';
  interval?: number; // In minutes
}

export interface SystemAction {
  type: SystemActionType;
  description: string;
  parameters: Record<string, any>;
  logicPreview?: string;
  spokenResponse?: string;
}

export interface VirtualFile {
  id: string;
  name: string;
  type: 'file' | 'folder';
  parentId?: string;
  extension?: string;
  size: string;
  lastModified: string;
  content?: any;
}
