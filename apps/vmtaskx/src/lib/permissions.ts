export type TaskAccessRole = 'OWNER' | 'ADMIN' | 'MANAGER' | 'MEMBER' | 'VIEWER' | 'GUEST';

export type TaskAction = 
  | 'create_task'
  | 'edit_task'
  | 'delete_task'
  | 'delete_project'
  | 'invite_member'
  | 'manage_custom_fields'
  | 'upload_test_report'
  | 'view_internal_chat'
  | 'view_public_deliverables'
  | 'change_status';

export const ROLE_PERMISSIONS: Record<TaskAccessRole, TaskAction[]> = {
  OWNER: [
    'create_task', 'edit_task', 'delete_task', 'delete_project', 'invite_member',
    'manage_custom_fields', 'upload_test_report', 'view_internal_chat', 
    'view_public_deliverables', 'change_status'
  ],
  ADMIN: [
    'create_task', 'edit_task', 'delete_task', 'invite_member',
    'manage_custom_fields', 'upload_test_report', 'view_internal_chat', 
    'view_public_deliverables', 'change_status'
  ],
  MANAGER: [
    'create_task', 'edit_task', 'upload_test_report', 'view_internal_chat', 
    'view_public_deliverables', 'change_status'
  ],
  MEMBER: [
    'edit_task', 'upload_test_report', 'view_internal_chat', 
    'view_public_deliverables', 'change_status'
  ],
  VIEWER: [
    'view_internal_chat', 'view_public_deliverables'
  ],
  // The newly added GUEST role restricts clients ONLY to public deliverables.
  GUEST: [
    'view_public_deliverables'
  ],
};

export const hasPermission = (
  role: TaskAccessRole | null | undefined,
  action: TaskAction
): boolean => {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].includes(action);
};

export const isClientGuest = (role: TaskAccessRole | null | undefined): boolean => {
  return role === 'GUEST';
};
