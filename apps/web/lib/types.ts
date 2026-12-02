export type Role = 'STUDENT' | 'TEACHER' | 'ADMIN';
export type BookingStatus = 'ACTIVE' | 'CANCELLED';

export interface User {
  id: number;
  email: string;
  fullName: string;
  role: Role;
}

export interface Room {
  id: number;
  number: string;
  building: string;
  capacity: number;
  hasProjector: boolean;
}

export interface Booking {
  id: number;
  roomId: number;
  userId: number;
  startsAt: string;
  endsAt: string;
  purpose: string | null;
  status: BookingStatus;
  room: Pick<Room, 'id' | 'number' | 'building' | 'capacity'>;
}

export interface Violation {
  code: string;
  message: string;
}

export interface RoomInput {
  number: string;
  building: string;
  capacity: number;
  hasProjector: boolean;
}

export interface BookingInput {
  roomId: number;
  startsAt: string;
  endsAt: string;
  purpose?: string;
}

export interface AvailabilityQuery {
  startsAt: string;
  endsAt: string;
  minCapacity?: number;
  hasProjector?: boolean;
}
