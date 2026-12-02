export interface IEventRecord {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

export interface IEventWithOrganizer extends IEventRecord {
  organizer: {
    id: number;
    name: string;
    email: string;
  };
}

export interface ICreateEventPayload {
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  price: number;
}

export interface IUpdateEventPayload {
  title?: string;
  description?: string;
  category?: string;
  date?: Date;
  location?: string;
  total_seats?: number;
  price?: number;
}
