import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { Course, CreateCoursePayload, UpdateCoursePayload } from '../../types';

export function useCourses() {
  return useQuery<Course[]>({
    queryKey: ['courses'],
    queryFn: async () => {
      const { data } = await apiClient.get('/courses');
      return data.data;
    },
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (course: CreateCoursePayload) => {
      const { data } = await apiClient.post('/courses', course);
      return data.data as Course;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['courses'] }),
  });
}

export function useUpdateCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...course }: UpdateCoursePayload) => {
      const { data } = await apiClient.put(`/courses/${id}`, course);
      return data.data as Course;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['courses'] }),
  });
}

export function useDeleteCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/courses/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['courses'] }),
  });
}
