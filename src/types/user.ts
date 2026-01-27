export interface CustomField {
  id: string;
  label: string;
  value: string;
}

export interface UserProfile {
  id: string;
  firstName: string;
  lastName: string;
  idNumber: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  signature: string | null;
  customFields: CustomField[];
  createdAt: number;
}

export const MAX_USERS = 4;
