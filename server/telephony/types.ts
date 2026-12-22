export interface DepartmentInfo {
  name: string;
  code: string;
  email: string;
  designation: string;
  jurisdiction: string;
}

export interface AvailableNumber {
  phoneNumber: string;
  friendlyName: string;
  locality?: string;
  region?: string;
  country: string;
  capabilities: {
    voice: boolean;
    sms: boolean;
  };
}

export interface ProvisionedNumberRecord {
  id: string;
  provider: 'twilio' | 'mock' | 'exotel' | 'plivo';
  phoneNumber: string;
  country: string;
  status: 'active' | 'released' | 'pending';
  purchasedAt: number;
  providerNumberId: string;
  isMock: boolean;
  capabilities?: {
    voice: boolean;
    sms: boolean;
  };
  voiceUrl?: string;
}

export interface CallLogRecord {
  id: string;
  callSid: string;
  fromNumber: string;
  toNumber: string;
  direction: 'inbound' | 'outbound';
  status: 'completed' | 'in-progress' | 'busy' | 'no-answer' | 'failed' | 'canceled';
  duration: number;
  recordingUrl?: string;
  transcript?: string;
  category: 'Municipal Problem' | 'Public Safety' | 'Emergency Assistance' | 'Support' | 'General';
  ivrDigits?: string;
  priority: 'Normal' | 'High' | 'CRITICAL';
  createdAt: number;
}

export interface CallComplaintRecord {
  id: string;
  callId: string;
  docketId: string;
  callerNumber: string;
  category: string;
  subcategory?: string;
  mode: string;
  description: string;
  recordingUrl?: string;
  urgencyLevel: 'Low' | 'Medium' | 'High' | 'CRITICAL';
  locationAddress: string;
  status: 'Submitted' | 'Verified by AI' | 'Work in Progress' | 'Escalated to Authorities' | 'Resolved';
  departmentCode: string;
  departmentName: string;
  createdAt: number;
}

export interface TelephonyStats {
  totalCalls: number;
  answeredCalls: number;
  missedCalls: number;
  totalComplaints: number;
  emergencyAlerts: number;
  activeNumber: ProvisionedNumberRecord | null;
  mode: 'live' | 'mock';
  providerName: string;
  hasCredentials: boolean;
}
