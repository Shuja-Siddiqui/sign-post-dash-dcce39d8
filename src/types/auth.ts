
export type UserRole = "agent" | "installer" | "maker" | "admin";

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  company?: string;
  phone?: string;
  avatar?: string;
  service_territories?: string[];
  is_active?: boolean;
  contractor_id?: string;
  license_info?: any;
  createdAt: Date;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  name: string;
  role: UserRole;
  company?: string;
  phone?: string;
}
