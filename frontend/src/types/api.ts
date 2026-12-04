export type UserRole = "user" | "admin";
export type TaskPriority = "low" | "medium" | "high";
export type TaskStatus = "todo" | "done" | "overdue";
export type TaskStatusFilter = "all" | "active" | "completed" | "overdue";
export type TaskSort = "position" | "created_at" | "-created_at" | "due_at" | "-due_at" | "priority";

export interface UserShort {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
}

export interface UserRead extends UserShort {
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
  tasks_total: number;
  tasks_completed: number;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  is_completed: boolean;
  priority: TaskPriority;
  status: TaskStatus;
  due_at: string | null;
  completed_at: string | null;
  position: number;
  tags: string[];
  created_at: string;
  updated_at: string;
  owner: UserShort;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface AuthResult extends TokenPair {
  user: UserRead;
}

export interface TaskStats {
  total: number;
  completed: number;
  active: number;
  overdue: number;
  high_priority: number;
  completion_rate: number;
  by_priority: Record<TaskPriority, number>;
  by_tag: Record<string, number>;
}

export interface AdminStats {
  users_total: number;
  users_active: number;
  users_blocked: number;
  users_admins: number;
  users_new_7d: number;
  tasks_total: number;
  tasks_active: number;
  tasks_completed: number;
  tasks_overdue: number;
}

export interface MessageResponse {
  detail: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  full_name: string;
  password: string;
}

export interface TaskInput {
  title: string;
  description?: string | null;
  priority: TaskPriority;
  due_at?: string | null;
  tags: string[];
}

export interface TaskPatch {
  title?: string;
  description?: string | null;
  is_completed?: boolean;
  priority?: TaskPriority;
  due_at?: string | null;
  tags?: string[];
}

export interface ProfileUpdateInput {
  full_name?: string;
  email?: string;
}

export interface PasswordChangeInput {
  current_password: string;
  new_password: string;
}

export interface UserAdminUpdateInput {
  full_name?: string;
  email?: string;
  role?: UserRole;
  is_active?: boolean;
}

export interface AdminPasswordReset {
  user: UserRead;
  temporary_password: string;
}

export interface TaskFilters {
  page: number;
  size: number;
  search: string;
  status: TaskStatusFilter;
  priority: TaskPriority | "all";
  tag: string;
  sort: TaskSort;
  owner_id?: string;
}
