import {
  useConciergeDocuments,
  useCreateDocument,
  useDeleteDocument,
  useDocuments,
  useIngestDocument,
  useIngestFile,
  useUpdateDocument,
} from "../admin-school/useDocuments";
import {
  useCreateTrainingSource,
  useDeleteTrainingSource,
  useKnowledgeStats,
  useStartTrainingJob,
  useTrainingJobs,
  useTrainingSources,
} from "../admin-school/useTraining";

export const useIndividualLibraryDocuments = useDocuments;
export const useCreateIndividualDocument = useCreateDocument;
export const useUpdateIndividualDocument = useUpdateDocument;
export const useDeleteIndividualDocument = useDeleteDocument;
export const useIndividualKnowledgeDocuments = useConciergeDocuments;
export const useIngestIndividualDocument = useIngestDocument;
export const useIngestIndividualFile = useIngestFile;
export const useIndividualTrainingSources = useTrainingSources;
export const useCreateIndividualTrainingSource = useCreateTrainingSource;
export const useDeleteIndividualTrainingSource = useDeleteTrainingSource;
export const useIndividualKnowledgeStats = useKnowledgeStats;
export const useIndividualTrainingJobs = useTrainingJobs;
export const useStartIndividualTrainingJob = useStartTrainingJob;
