export interface TaskHistoryResponseDto {
  id: string;
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
  updatedBy: {
    id: string;
    name: string;
    avatar: string | null;
  };
  createdAt: string;
}
