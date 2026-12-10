/** Error body returned by the API's global exception filter. */
export interface ApiErrorBody {
  statusCode: number;
  message: string;
  error: true;
}
