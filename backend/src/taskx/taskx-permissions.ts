export enum TaskPermission {
  // Team Management
  TEAM_MANAGE = 'team.manage',
  TEAM_VIEW = 'team.view',

  // Project Management
  PROJECT_CREATE = 'project.create',
  PROJECT_EDIT = 'project.edit',
  PROJECT_DELETE = 'project.delete',
  PROJECT_VIEW = 'project.view',

  // Task Operations
  TASK_CREATE = 'task.create',
  TASK_EDIT = 'task.edit',
  TASK_DELETE = 'task.delete',
  TASK_ASSIGN = 'task.assign',
  TASK_VIEW = 'task.view',

  // Sprint Operations
  SPRINT_MANAGE = 'sprint.manage',
  SPRINT_VIEW = 'sprint.view',

  // Communications
  COMMENT_CREATE = 'comment.create',
  COMMENT_DELETE_OWN = 'comment.delete_own',
  COMMENT_DELETE_ANY = 'comment.delete_any',

  // Labels & Tags
  LABEL_MANAGE = 'label.manage',
}

export const DEFAULT_ROLE_PERMISSIONS: Record<string, TaskPermission[]> = {
  OWNER: Object.values(TaskPermission),
  ADMIN: [
    TaskPermission.TEAM_MANAGE,
    TaskPermission.TEAM_VIEW,
    TaskPermission.PROJECT_CREATE,
    TaskPermission.PROJECT_EDIT,
    TaskPermission.PROJECT_VIEW,
    TaskPermission.TASK_CREATE,
    TaskPermission.TASK_EDIT,
    TaskPermission.TASK_ASSIGN,
    TaskPermission.TASK_VIEW,
    TaskPermission.SPRINT_MANAGE,
    TaskPermission.SPRINT_VIEW,
    TaskPermission.COMMENT_CREATE,
    TaskPermission.COMMENT_DELETE_OWN,
    TaskPermission.LABEL_MANAGE,
  ],
  MANAGER: [
    TaskPermission.TEAM_VIEW,
    TaskPermission.PROJECT_EDIT,
    TaskPermission.PROJECT_VIEW,
    TaskPermission.TASK_CREATE,
    TaskPermission.TASK_EDIT,
    TaskPermission.TASK_ASSIGN,
    TaskPermission.TASK_VIEW,
    TaskPermission.SPRINT_MANAGE,
    TaskPermission.SPRINT_VIEW,
    TaskPermission.COMMENT_CREATE,
    TaskPermission.COMMENT_DELETE_OWN,
    TaskPermission.LABEL_MANAGE,
  ],
  MEMBER: [
    TaskPermission.TEAM_VIEW,
    TaskPermission.PROJECT_VIEW,
    TaskPermission.TASK_CREATE,
    TaskPermission.TASK_EDIT,
    TaskPermission.TASK_ASSIGN,
    TaskPermission.TASK_VIEW,
    TaskPermission.SPRINT_VIEW,
    TaskPermission.COMMENT_CREATE,
    TaskPermission.COMMENT_DELETE_OWN,
  ],
  VIEWER: [
    TaskPermission.TEAM_VIEW,
    TaskPermission.PROJECT_VIEW,
    TaskPermission.TASK_VIEW,
    TaskPermission.SPRINT_VIEW,
  ],
  GUEST: [
    TaskPermission.PROJECT_VIEW,
    TaskPermission.TASK_VIEW,
  ],
};
