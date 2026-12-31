export interface TicketMessage {
  id: string;
  sender: 'Admin' | 'Dev' | 'Student' | 'Editor' | string;
  text: string;
  image: string | null;
  date: string;
  devName?: string;
}

export interface TicketData {
  id: string;
  userId?: string | null;
  userEmail?: string | null;
  title: string;
  description: string;
  date: string;
  status: 'Abierto' | 'Resuelto';
  image: string | null;
  imageName: string | null;
  messages?: TicketMessage[];
  adminAgreedToClose?: boolean;
  devAgreedToClose?: boolean;
}
