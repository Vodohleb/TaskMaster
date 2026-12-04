import { api } from "@/lib/api";
import type {
  AdminPasswordReset,
  AdminStats,
  AuthResult,
  LoginInput,
  MessageResponse,
  Page,
  PasswordChangeInput,
  ProfileUpdateInput,
  RegisterInput,
  Task,
  TaskFilters,
  TaskInput,
  TaskPatch,
  TaskStats,
  UserAdminUpdateInput,
  UserRead,
  UserRole,
} from "@/types/api";

export const authApi = {
  login: (input: LoginInput) =>
    api.post<AuthResult>("/auth/login", input, { auth: false }),
  register: (input: RegisterInput) =>
    api.post<AuthResult>("/auth/register", input, { auth: false }),
};

export const usersApi = {
  me: (signal?: AbortSignal) => api.get<UserRead>("/users/me", { signal }),
  updateMe: (input: ProfileUpdateInput) => api.patch<UserRead>("/users/me", input),
  changePassword: (input: PasswordChangeInput) =>
    api.post<MessageResponse>("/users/me/password", input),
};

export const tasksApi = {
  list: (filters: TaskFilters, signal?: AbortSignal) =>
    api.get<Page<Task>>("/tasks", {
      signal,
      query: {
        page: filters.page,
        size: filters.size,
        search: filters.search || undefined,
        status: filters.status,
        priority: filters.priority === "all" ? undefined : filters.priority,
        tag: filters.tag || undefined,
        sort: filters.sort,
        owner_id: filters.owner_id,
      },
    }),
  stats: (ownerId?: string, signal?: AbortSignal) =>
    api.get<TaskStats>("/tasks/stats", { signal, query: { owner_id: ownerId } }),
  create: (input: TaskInput) => api.post<Task>("/tasks", input),
  update: (id: string, input: TaskPatch) => api.patch<Task>(`/tasks/${id}`, input),
  toggle: (id: string) => api.post<Task>(`/tasks/${id}/toggle`),
  remove: (id: string) => api.delete<null>(`/tasks/${id}`),
  clearCompleted: () => api.delete<MessageResponse>("/tasks/completed"),
};

export interface AdminUserQuery {
  page: number;
  size: number;
  search?: string;
  role?: UserRole;
  is_active?: boolean;
}

export const adminApi = {
  stats: (signal?: AbortSignal) => api.get<AdminStats>("/admin/stats", { signal }),
  users: (query: AdminUserQuery, signal?: AbortSignal) =>
    api.get<Page<UserRead>>("/admin/users", {
      signal,
      query: {
        page: query.page,
        size: query.size,
        search: query.search || undefined,
        role: query.role,
        is_active: query.is_active,
      },
    }),
  createUser: (input: { email: string; full_name: string; password: string }) =>
    api.post<UserRead>("/admin/users", input),
  updateUser: (id: string, input: UserAdminUpdateInput) =>
    api.patch<UserRead>(`/admin/users/${id}`, input),
  resetPassword: (id: string) =>
    api.post<AdminPasswordReset>(`/admin/users/${id}/reset-password`),
  deleteUser: (id: string) => api.delete<null>(`/admin/users/${id}`),
};
