export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface User {
  id: string;
  email: string;
  name?: string;
  profileImageUrl?: string | null;
}

export interface Project {
  id: string;
  name: string;
  description?: string | null;
  team?: {
    id: string;
    name: string;
  } | null;
  settings?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    tasks: number;
  };
}

export interface Task {
  id: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string | null;
  projectId: string;
  assigneeId?: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  project?: {
    id: string;
    name: string;
  } | null;
  assignee?: User | null;
  createdBy?: User | null;
  commentsCount?: number;
}

export interface TaskComment {
  id: string;
  content: string;
  taskId: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  user?: User;
}

export interface TaskActivity {
  id: string;
  taskId: string;
  actorUserId: string;
  action: TaskActivityAction;
  fromValue?: string | null;
  toValue?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  actor?: User;
}

export type TaskActivityAction =
  | 'TASK_CREATED'
  | 'TASK_UPDATED'
  | 'STATUS_CHANGED'
  | 'PRIORITY_CHANGED'
  | 'ASSIGNEE_CHANGED'
  | 'DUE_DATE_CHANGED'
  | 'DESCRIPTION_CHANGED'
  | 'TITLE_CHANGED'
  | 'COMMENT_ADDED'
  | 'COMMENT_DELETED';

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface TaskListResponse {
  data: Task[];
  pagination: PaginationInfo;
}

export interface ProjectListResponse {
  data: Project[];
  pagination: PaginationInfo;
}

export interface CommentListResponse {
  data: TaskComment[];
  pagination: PaginationInfo;
}

export interface ActivityListResponse {
  data: TaskActivity[];
  pagination: PaginationInfo;
}

export interface CreateTaskDto {
  projectId: string;
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string;
  dueDate?: string;
}

export interface UpdateTaskDto {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string | null;
  dueDate?: string | null;
}

export interface ListTasksQuery {
  page?: number;
  limit?: number;
  projectId?: string;
  assigneeId?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  search?: string;
}

export interface CreateCommentDto {
  content: string;
}

export const STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  DONE: 'Done',
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

export const PRIORITY_COLORS: Record<TaskPriority, string> = {
  LOW: 'text-muted bg-gray-100',
  MEDIUM: 'text-primary bg-blue-100',
  HIGH: 'text-orange-600 bg-orange-100',
  URGENT: 'text-danger bg-red-100',
};

export const STATUS_COLORS: Record<TaskStatus, string> = {
  TODO: 'text-gray-600 bg-gray-100',
  IN_PROGRESS: 'text-primary bg-blue-100',
  DONE: 'text-success bg-green-100',
};