import { useQuery } from '@tanstack/react-query';
import apiClient from '../../lib/api-client';
import type { AcademicOverview, StudentAcademicRecord } from '../../types';

export function useAcademicsOverview() {
  return useQuery<AcademicOverview>({
    queryKey: ['academics', 'overview'],
    queryFn: async () => {
      const { data } = await apiClient.get('/academics');
      return data.data;
    },
  });
}

export function useStudentAcademicRecord(studentId: string) {
  return useQuery<StudentAcademicRecord>({
    queryKey: ['academics', 'student', studentId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/academics/student/${studentId}`);
      return data.data;
    },
    enabled: !!studentId,
  });
}
