// Error and message bodies of linked-me-api
export interface ApiValidationField {
  key: string; // full path: categories.2.name
  code: string;
}

export interface ApiError {
  statusCode: number;
  error: string;
  message: string;
  code?: string;
  params?: { fields?: ApiValidationField[]; [key: string]: unknown };
}

export interface ApiMessage {
  message: string;
  code: string;
  params?: Record<string, unknown>;
}
