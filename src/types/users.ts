export interface User {
  id: string | number;
  name: string;
  email: string;
  role: 'EDITOR' | 'STUDENT' | 'ADMIN';
  status: 'Activo' | 'Pendiente' | 'Inactivo';
  lastActivity: string;
  phone?: string;
  avatarUrl?: string;
  createdAt?: string;
}

export const USERS: User[] = [];
