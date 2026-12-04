export interface UserIdentity {
  user_id?: number;
  email?: string;
}

export interface ApiHealthResponse {
  success: boolean;
  status: string;
  message: string;
  server_ip?: string;
  timestamp?: string;
}

export interface BaseApiResponse {
  success: boolean;
  status?: string;
  message?: string;
}
