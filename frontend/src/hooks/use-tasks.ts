import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { tasksApi } from "@/api/endpoints";
import type { TaskFilters, TaskInput, TaskPatch } from "@/types/api";

const TASKS_KEY = "tasks";
const STATS_KEY = "task-stats";

export function useTasks(filters: TaskFilters) {
  return useQuery({
    queryKey: [TASKS_KEY, filters],
    queryFn: ({ signal }) => tasksApi.list(filters, signal),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}

export function useTaskStats(ownerId?: string) {
  return useQuery({
    queryKey: [STATS_KEY, ownerId ?? "self"],
    queryFn: ({ signal }) => tasksApi.stats(ownerId, signal),
    staleTime: 30_000,
  });
}

function useInvalidateTasks() {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: [TASKS_KEY] }),
      queryClient.invalidateQueries({ queryKey: [STATS_KEY] }),
    ]);
  };
}

export function useCreateTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: (input: TaskInput) => tasksApi.create(input),
    onSuccess: invalidate,
  });
}

export function useUpdateTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: TaskPatch }) =>
      tasksApi.update(id, input),
    onSuccess: invalidate,
  });
}

export function useToggleTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: (id: string) => tasksApi.toggle(id),
    onSuccess: invalidate,
  });
}

export function useDeleteTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: (id: string) => tasksApi.remove(id),
    onSuccess: invalidate,
  });
}

export function useClearCompleted() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: () => tasksApi.clearCompleted(),
    onSuccess: invalidate,
  });
}
