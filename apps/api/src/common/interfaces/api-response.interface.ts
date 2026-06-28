export interface ApiSuccessResponse<T> {
  statusCode: number;
  message: string;
  data: T;
  meta?: unknown;
}
