export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type IssueType = 'TASK' | 'BUG' | 'STORY' | 'EPIC' | 'FEATURE' | 'IMPROVEMENT' | 'QUESTION';
export type SprintStatus = 'PLANNING' | 'ACTIVE' | 'COMPLETED';


export interface Team {
  id: string;
  name: string;
  description?: string | null;
  tenantId: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    members: number;
    projects: number;
  };
}

export interface TeamListResponse {
  data: Team[];
  pagination: PaginationInfo;
}

export interface User {
  id: string;
  email: string;
  name?: string;
  profileImageUrl?: string | null;
  role?: string;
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
  issueType: IssueType;
  dueDate?: string | null;
  startDate?: string | null;
  projectId: string;
  sprintId?: string | null;
  assigneeId?: string | null;
  createdById: string;
  storyPoints?: number | null;
  createdAt: string;
  updatedAt: string;
  order?: number;
  project?: {
    id: string;
    name: string;
  } | null;
  assignee?: User | null;
  createdBy?: User | null;
  commentsCount?: number;
  subtasks?: Subtask[];
  attachments?: Attachment[];
  timeEntries?: TimeEntry[];
  labels?: { label: Label }[];
  sprint?: Sprint | null;
}

export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  completed: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface Attachment {
  id: string;
  taskId: string;
  filename: string;
  url: string;
  mimeType?: string;
  size?: number;
  uploadedById: string;
  createdAt: string;
}

export interface TimeEntry {
  id: string;
  taskId: string;
  userId: string;
  minutes: number;
  description?: string;
  startedAt: string;
  endedAt?: string;
  createdAt: string;
  user?: User;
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
  issueType?: IssueType;
  assigneeId?: string;
  dueDate?: string;
  startDate?: string;
  sprintId?: string;
  storyPoints?: number;
  labelIds?: string[];
}

export interface UpdateTaskDto {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  issueType?: IssueType;
  assigneeId?: string | null;
  dueDate?: string | null;
  startDate?: string | null;
  sprintId?: string | null;
  storyPoints?: number;
  labelIds?: string[];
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
  REVIEW: 'In Review',
  DONE: 'Done',
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

export const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  TASK: 'Task',
  BUG: 'Bug',
  STORY: 'Story',
  EPIC: 'Epic',
  FEATURE: 'Feature',
  IMPROVEMENT: 'Improvement',
  QUESTION: 'Question',
};

export const ISSUE_TYPE_ICONS: Record<IssueType, string> = {
  TASK: '☑',
  BUG: '🐛',
  STORY: '📖',
  EPIC: '⚡',
  FEATURE: '✨',
  IMPROVEMENT: '📈',
  QUESTION: '❓',
};

export const ISSUE_TYPE_COLORS: Record<IssueType, string> = {
  TASK: 'text-blue-400 bg-blue-500/10',
  BUG: 'text-rose-400 bg-rose-500/10',
  STORY: 'text-emerald-400 bg-emerald-500/10',
  EPIC: 'text-violet-400 bg-violet-500/10',
  FEATURE: 'text-amber-400 bg-amber-500/10',
  IMPROVEMENT: 'text-cyan-400 bg-cyan-500/10',
  QUESTION: 'text-orange-400 bg-orange-500/10',
};

export const PRIORITY_COLORS: Record<TaskPriority, string> = {
  LOW: 'text-slate-400 bg-slate-500/10',
  MEDIUM: 'text-blue-400 bg-blue-500/10',
  HIGH: 'text-orange-400 bg-orange-500/10',
  URGENT: 'text-rose-400 bg-rose-500/10',
};

export const STATUS_COLORS: Record<TaskStatus, string> = {
  TODO: 'text-slate-400 bg-slate-500/10',
  IN_PROGRESS: 'text-blue-400 bg-blue-500/10',
  REVIEW: 'text-amber-400 bg-amber-500/10',
  DONE: 'text-emerald-400 bg-emerald-500/10',
};

export interface Label {
  id: string;
  projectId: string;
  tenantId: string;
  name: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface Sprint {
  id: string;
  projectId: string;
  tenantId: string;
  name: string;
  goal?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  status: SprintStatus;
  createdAt: string;
  updatedAt: string;
  _count?: { tasks: number };
}

export type CalendarView = 'month' | 'week' | 'day';

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  task: Task;
}

export interface TimeReport {
  userId: string;
  user?: User;
  totalMinutes: number;
  tasksCount: number;
  entries: TimeEntry[];
}

export interface CreateSubtaskDto {
  title: string;
  completed?: boolean;
}

export interface UpdateSubtaskDto {
  title?: string;
  completed?: boolean;
  order?: number;
}

export interface CreateAttachmentDto {
  filename: string;
  url: string;
  mimeType?: string;
  size?: number;
}

export interface CreateTimeEntryDto {
  minutes: number;
  description?: string;
  startedAt?: string;
  endedAt?: string;
}

export interface UpdateTimeEntryDto {
  minutes?: number;
  description?: string;
  startedAt?: string;
  endedAt?: string;
}
export interface ProjectMember {
  id: string;
  projectId: string;
  userId: string;
  role: string;
  user: User;
  createdAt: string;
}
