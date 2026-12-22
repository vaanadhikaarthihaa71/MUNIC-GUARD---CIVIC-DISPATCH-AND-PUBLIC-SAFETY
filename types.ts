export enum ReportMode {
  INFRASTRUCTURE = 'City Repair',
  SECURITY = 'Public Safety',
  AUTO_DETECT = 'Upload & Route'
}

export enum Category {
  // Infrastructure
  LAMP = 'Street Lamp',
  WATER_TANK = 'Water Tank',
  ROAD = 'Road/Pavement',
  SEWAGE = 'Sewage/Drainage',
  
  // Security
  VIOLENCE = 'Violent Action',
  THEFT = 'Theft/Robbery',
  VANDALISM = 'Vandalism',
  SUSPICIOUS = 'Suspicious Activity',
  
  // General
  OTHER = 'Other Concern'
}

export enum ReportStatus {
  SUBMITTED = 'Submitted',
  VERIFIED = 'Verified by AI',
  IN_PROGRESS = 'Work in Progress',
  ESCALATED = 'Escalated to Authorities',
  RESOLVED = 'Resolved'
}

export type AppTab = 'report' | 'history' | 'sentinel' | 'emergency' | 'telephony';

export interface DepartmentInfo {
  name: string;
  code: string;
  email: string;
  designation: string;
  jurisdiction: string;
}

export interface Report {
  id: string;
  mode: ReportMode;
  category: Category;
  description: string;
  images: string[];
  video?: string;
  location: {
    latitude?: number;
    longitude?: number;
    manualAddress: string;
  };
  status: ReportStatus;
  timestamp: number;
  aiAnalysis?: string;
  urgencyLevel?: 'Low' | 'Medium' | 'High' | 'CRITICAL';
  environmentalImpact?: {
    wastedResources: string;
    safetyRiskScore: number;
  };
  escalationReason?: string;
  escalatedTimestamp?: number;
  detectedIssue?: string;
  department?: DepartmentInfo;
  autoDetected?: boolean;
  reporterName?: string;
  isCompound?: boolean;
  compoundPairId?: string;
  bookingSource?: 'WEB_PORTAL' | 'IVR_BUTTON_PHONE' | 'EMERGENCY_SOS';
  callerPhoneNumber?: string;
  ivrDocketNumber?: string;
  dialpadTrail?: string;
}

export interface MultiIssueItem {
  category: Category;
  detectedIssue: string;
  urgency: 'Low' | 'Medium' | 'High' | 'CRITICAL';
  analysis: string;
  department: DepartmentInfo;
  environmentalImpact: {
    wastedResources: string;
    safetyRiskScore: number;
  };
}

export interface MultiIssueAnalysisResult {
  isCompound: boolean;
  overallSummary: string;
  issueA: MultiIssueItem;
  issueB: MultiIssueItem;
}

export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export interface CitizenComplaintRecord {
  id: string;
  registeredAt: number;
  department: string;
  category: string;
  location: string;
  image: string | null;
  approvalStatus: ApprovalStatus;
  source?: string;
}

export interface AdminComplaintRecord {
  id: string;
  source: string;
  registeredAt: number;
  citizenName: string;
  citizenPhone: string;
  department: string;
  category: string;
  location: string;
  image: string | null;
  approvalStatus: ApprovalStatus;
  approvalUpdatedAt?: number;
}
