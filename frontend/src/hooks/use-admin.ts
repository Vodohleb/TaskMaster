import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { adminApi, type AdminUserQuery } from "@/api/endpoints";
import type { UserAdminUpdateInput } from "@/types/api";

const ADMIN_USERS_KEY = "admin-users";
const ADMIN_STATS_KEY = "admin-stats";

export function useAdminStats() {
  return useQuery({
    queryKey: [ADMIN_STATS_KEY],
    queryFn: ({ signal }) => adminApi.stats(signal),
    staleTime: 20_000,
  });
}

export function useAdminUsers(query: AdminUserQuery) {
  return useQuery({
    queryKey: [ADMIN_USERS_KEY, query],
    queryFn: ({ signal }) => adminApi.users(query, signal),
    placeholderData: keepPreviousData,
  });
}

function useInvalidateAdmin() {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: [ADMIN_USERS_KEY] }),
      queryClient.invalidateQueries({ queryKey: [ADMIN_STATS_KEY] }),
    ]);
  };
}

export function useUpdateUser() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UserAdminUpdateInput }) =>
      adminApi.updateUser(id, input),
    onSuccess: invalidate,
  });
}

export function useCreateUser() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: (input: { email: string; full_name: string; password: string }) =>
      adminApi.createUser(input),
    onSuccess: invalidate,
  });
}

export function useResetPassword() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: (id: string) => adminApi.resetPassword(id),
    onSuccess: invalidate,
  });
}

export function useDeleteUser() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: (id: string) => adminApi.deleteUser(id),
    onSuccess: invalidate,
  });
}
