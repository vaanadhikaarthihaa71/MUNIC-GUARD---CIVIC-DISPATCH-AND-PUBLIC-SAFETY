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

export type VerificationStatus = 'PASS' | 'MISMATCH' | 'UNCLEAR';

export type EmailDeliveryStatus = 'pending' | 'sent' | 'failed' | 'not_configured';

export interface EmailDeliveryResult {
  status: EmailDeliveryStatus;
  recipient: string;
  provider?: string;
  attempts: number;
  messageId?: string;
  error?: string;
  sentAt?: number;
  updatedAt: number;
}

export interface DuplicateComplaintInfo {
  id: string;
  category: string;
  department: string;
  image: string | null;
  distanceMeters: number;
  registeredAt: number;
  matchType: 'exact_sha256' | 'perceptual_hash' | 'visual_ai';
  similarityScore: number;
  followerCount?: number;
}

export interface CitizenComplaintRecord {
  id: string;
  registeredAt: number;
  department: string;
  category: string;
  location: string;
  latitude?: number;
  longitude?: number;
  image: string | null;
  approvalStatus: ApprovalStatus;
  source?: string;
  emailDeliveryStatus?: EmailDeliveryStatus;
  officerEmail?: string;
  followerCount?: number;
  isFollowing?: boolean;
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
  latitude?: number;
  longitude?: number;
  image: string | null;
  approvalStatus: ApprovalStatus;
  approvalUpdatedAt?: number;
  emailDeliveryStatus?: EmailDeliveryStatus;
  emailDeliveryAttempts?: number;
  emailDeliveryError?: string;
  emailProvider?: string;
  officerEmail?: string;
  followerCount?: number;
}
