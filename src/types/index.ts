export interface SystemUser {
  EmployeeID: string;
  FullName: string;
  Email: string;
  Role: 'Admin' | 'Employee';
  Timestamp?: string;
}

export interface Employee {
  EmployeeID: string;
  SlNo?: string;
  FullName: string;
  Department?: string;
  Age?: string;
  Gender?: string;
  EDTA?: string;
  Clotted?: string;
  Email: string;
  UpdatedBy?: string;
  BloodTest?: string;
  UrineTest?: string;
  SputumTest?: string;
  StoolTest?: string;
  AudiometryRightEar?: string;
  AudiometryLeftEar?: string;
  Deaf?: string;
  Spirometry?: string;
  ECG?: string;
  Xray?: string;
  VisionLeftEye?: string;
  VisionRightEye?: string;
  ColorBlindness?: string;
  Vaccine?: string;
  Height?: string;
  Weight?: string;
  BP?: string;
  Pulse?: string;
  DoctorConsultation?: string;
  Timestamp?: string;
}

export interface ApiResponse<T> {
  data?: T;
  success?: boolean;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  offset: number;
  limit: number;
}

