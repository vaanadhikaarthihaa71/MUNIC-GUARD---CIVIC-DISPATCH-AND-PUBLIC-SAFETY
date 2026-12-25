import {
  Category,
  ReportMode,
  DepartmentInfo,
  MultiIssueAnalysisResult,
  VerificationStatus,
  DuplicateComplaintInfo,
  EmailDeliveryResult,
  Report
} from '../types';
import { optimizeImageList, prepareImageForAnalysis } from '../utils/imageCompressor';
import { ClientImageFingerprint } from '../utils/imageFingerprint';

export interface AnalysisResult {
  verificationStatus: VerificationStatus;
  analysis: string;
  urgency: 'Low' | 'Medium' | 'High' | 'CRITICAL';
  isFalseAccusation: boolean;
  rejectionReason?: string;
  detectedCategory?: Category;
  detectedIssue?: string;
  department?: DepartmentInfo;
  environmentalImpact: {
    wastedResources: string;
    safetyRiskScore: number;
  };
  modelUsed?: string;
  analysisTimeMs?: number;
}

export class VerificationRequestError extends Error {
  statusCode: number;
  retryable: boolean;

  constructor(message: string, statusCode = 502, retryable = true) {
    super(message);
    this.name = 'VerificationRequestError';
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

export class DuplicateComplaintError extends Error {
  existingComplaint: DuplicateComplaintInfo;

  constructor(message: string, existingComplaint: DuplicateComplaintInfo) {
    super(message);
    this.name = 'DuplicateComplaintError';
    this.existingComplaint = existingComplaint;
  }
}

export const getDepartmentForCategory = (category: Category, mode?: ReportMode): DepartmentInfo => {
  const isSecurityCategory =
    category === Category.VIOLENCE ||
    category === Category.THEFT ||
    category === Category.VANDALISM ||
    category === Category.SUSPICIOUS;

  if (mode === ReportMode.SECURITY || isSecurityCategory) {
    switch (category) {
      case Category.VIOLENCE:
        return {
          name: 'Law Enforcement & Police Dispatch Bureau',
          code: 'POLICE_DISPATCH',
          email: 'police-dispatch@city.gov.in',
          designation: 'Station House Officer / City Crime Control Room',
          jurisdiction: 'Violent Incidents, Physical Altercations, Immediate Law & Order'
        };
      case Category.THEFT:
        return {
          name: 'Law Enforcement & Police Dispatch Bureau',
          code: 'POLICE_DISPATCH',
          email: 'police-dispatch@city.gov.in',
          designation: 'Station House Officer / Crime Investigation Cell',
          jurisdiction: 'Theft, Robbery, Burglary, Property Crime Evidence'
        };
      case Category.VANDALISM:
        return {
          name: 'Law Enforcement & Police Dispatch Bureau',
          code: 'POLICE_DISPATCH',
          email: 'police-dispatch@city.gov.in',
          designation: 'Station House Officer / Municipal Property Protection Wing',
          jurisdiction: 'Vandalism, Public Property Damage, Graffiti & Defacement'
        };
      case Category.SUSPICIOUS:
        return {
          name: 'Law Enforcement & Police Dispatch Bureau',
          code: 'POLICE_DISPATCH',
          email: 'police-dispatch@city.gov.in',
          designation: 'Station House Officer / Public Safety Monitoring Desk',
          jurisdiction: 'Suspicious Activity, Trespassing, Safety Threats & Surveillance'
        };
      default:
        return {
          name: 'Law Enforcement & Police Dispatch Bureau',
          code: 'POLICE_DISPATCH',
          email: 'police-dispatch@city.gov.in',
          designation: 'Station House Officer / City Crime Control Room',
          jurisdiction: 'Public Safety, CCTV Evidence, Law & Order'
        };
    }
  }

  switch (category) {
    case Category.SEWAGE:
      return {
        name: 'Municipal Sewerage Department / Local Body',
        code: 'SEWERAGE_LOCAL_BODY',
        email: 'sewerage.sanitation@municipal.gov.in',
        designation: 'Chief Sanitation & Sewerage Officer, Local Body',
        jurisdiction: 'Sewage Overflows, Blocked Drainage, Wastewater Sanitation'
      };

    case Category.WATER_TANK:
      return {
        name: 'TWAD Board & Municipal Water Works Authority',
        code: 'WATER_WORKS_TWAD',
        email: 'waterworks-twad@city.gov.in',
        designation: 'Superintending Engineer, Municipal Water Supply & Reservoirs',
        jurisdiction: 'Overhead Water Tanks, Public Sump Infrastructure, Trunk Water Mains'
      };

    case Category.LAMP:
      return {
        name: 'Municipal Corporation / Panchayat / Electricity Authority',
        code: 'ELECTRICITY_PANCHAYAT',
        email: 'electricity.panchayat@municipal.gov.in',
        designation: 'Assistant Electrical Inspector & Public Lighting Officer',
        jurisdiction: 'Streetlights, Inoperative Luminaires, Public Grid Illumination'
      };

    case Category.ROAD:
      return {
        name: 'PWD / Municipal Engineering Department',
        code: 'PWD_ENGINEERING',
        email: 'pwd.engineering.roads@municipal.gov.in',
        designation: 'Executive Engineer (PWD & Municipal Engineering)',
        jurisdiction: 'Potholes, Damaged Roads, Asphalt Resurfacing, Footpaths'
      };

    default:
      return {
        name: 'Municipal Corporation Public Grievance Cell',
        code: 'MUNICIPAL_GENERAL',
        email: 'municipal-office@city.gov.in',
        designation: 'Municipal Commissioner / Grievance Redressal Officer',
        jurisdiction: 'General Civic Amenities & Urban Infrastructure'
      };
  }
};

const inFlightAnalysis = new Map<string, Promise<AnalysisResult>>();

/**
 * Calls server-side category-specific image verification using a single cached
 * 512px/0.65 JPEG for minimal latency. Deduplicates simultaneous calls for the
 * exact same image + category. Never silently bypasses errors or fabricates PASS.
 */
export const analyzeReport = async (
  mode: ReportMode,
  category: Category | null,
  images: string[],
  description: string
): Promise<AnalysisResult> => {
  const primaryRaw = images[0] || '';
  const dedupeKey = `${mode}::${category || 'AUTO'}::${primaryRaw.length}:${primaryRaw.slice(-64)}`;
  const existing = inFlightAnalysis.get(dedupeKey);
  if (existing) {
    return existing;
  }

  const run = (async (): Promise<AnalysisResult> => {
    const preparedImage = primaryRaw ? await prepareImageForAnalysis(primaryRaw) : '';
    const optimizedImages = preparedImage ? [preparedImage] : [];

    // Above worst-case server time (8s timeout + max 2 short retries) to avoid orphaned requests
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 26000);

    let response: Response;
    try {
      response = await fetch('/api/analyze-report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          mode,
          category,
          images: optimizedImages,
          description
        }),
        signal: controller.signal
      });
    } catch (err: any) {
      clearTimeout(timeoutId);
      if (err?.name === 'AbortError') {
        throw new VerificationRequestError(
          'Image check took too long to respond. Please try again.',
          504,
          true
        );
      }
      throw new VerificationRequestError(
        'Unable to reach the verification service. Please check your connection and try again.',
        503,
        true
      );
    } finally {
      clearTimeout(timeoutId);
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new VerificationRequestError(
        data?.error || 'Unable to verify the uploaded image right now. Please try again.',
        response.status,
        data?.retryable !== false
      );
    }

    if (!data || !['PASS', 'MISMATCH', 'UNCLEAR'].includes(data.verificationStatus)) {
      throw new VerificationRequestError(
        'Received an incomplete verification response. Please try again.',
        502,
        true
      );
    }

    return data as AnalysisResult;
  })();

  inFlightAnalysis.set(dedupeKey, run);
  try {
    return await run;
  } finally {
    inFlightAnalysis.delete(dedupeKey);
  }
};

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  existingComplaint?: DuplicateComplaintInfo;
  checkedCount: number;
  checkTimeMs: number;
  storageBackend?: 'firestore' | 'memory';
  skippedReason?: string;
}

export const checkDuplicateComplaint = async (params: {
  authToken: string;
  category: Category;
  latitude?: number;
  longitude?: number;
  image: string;
  fingerprint: ClientImageFingerprint;
}): Promise<DuplicateCheckResult> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  let response: Response;
  try {
    response = await fetch('/api/complaints/check-duplicate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.authToken}`
      },
      body: JSON.stringify({
        category: params.category,
        latitude: params.latitude,
        longitude: params.longitude,
        image: params.image,
        imageSha256: params.fingerprint.sha256,
        imageDHash: params.fingerprint.dHash,
        imageAHash: params.fingerprint.aHash,
        imageColorSig: params.fingerprint.colorSig
      }),
      signal: controller.signal
    });
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err?.name === 'AbortError') {
      throw new VerificationRequestError('Checking for existing complaints timed out. Please try again.', 504, true);
    }
    throw new VerificationRequestError('Unable to check for existing complaints right now. Please try again.', 503, true);
  } finally {
    clearTimeout(timeoutId);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new VerificationRequestError(
      data?.error || 'Unable to check for existing complaints right now. Please try again.',
      response.status,
      true
    );
  }

  return data as DuplicateCheckResult;
};

export interface SubmitComplaintResult {
  complaint: any;
  emailDelivery: EmailDeliveryResult;
  idempotentReplay: boolean;
  storageBackend?: 'firestore' | 'memory';
}

export const submitVerifiedComplaint = async (params: {
  authToken: string;
  report: Report;
  idempotencyKey: string;
  fingerprint?: ClientImageFingerprint;
}): Promise<SubmitComplaintResult> => {
  const response = await fetch('/api/complaints', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.authToken}`
    },
    body: JSON.stringify({
      ...params.report,
      idempotencyKey: params.idempotencyKey,
      imageSha256: params.fingerprint?.sha256,
      imageDHash: params.fingerprint?.dHash,
      imageAHash: params.fingerprint?.aHash,
      imageColorSig: params.fingerprint?.colorSig
    })
  });

  const data = await response.json().catch(() => ({}));
  if (response.status === 409 && data?.code === 'DUPLICATE_COMPLAINT' && data?.existingComplaint) {
    throw new DuplicateComplaintError(
      data?.error || 'This issue appears to have already been reported by another citizen nearby.',
      data.existingComplaint as DuplicateComplaintInfo
    );
  }
  if (!response.ok) {
    throw new VerificationRequestError(
      data?.error || 'Unable to submit your complaint right now. Please try again.',
      response.status,
      response.status >= 500
    );
  }

  return data as SubmitComplaintResult;
};

export const getEmailDeliveryStatus = async (params: {
  authToken: string;
  complaintId: string;
}): Promise<EmailDeliveryResult> => {
  const response = await fetch(`/api/complaints/${encodeURIComponent(params.complaintId)}/email-status`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${params.authToken}`
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.emailDelivery) {
    throw new Error(data?.error || 'Unable to check email delivery status.');
  }
  return data.emailDelivery as EmailDeliveryResult;
};

export const retryOfficerEmail = async (params: {
  authToken: string;
  complaintId: string;
}): Promise<EmailDeliveryResult> => {
  const response = await fetch(`/api/complaints/${encodeURIComponent(params.complaintId)}/retry-email`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.authToken}`
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.emailDelivery) {
    throw new Error(data?.error || 'Unable to retry email notification.');
  }
  return data.emailDelivery as EmailDeliveryResult;
};

export interface FollowComplaintResult {
  complaintId: string;
  followerCount: number;
  isFollowing: boolean;
  alreadyFollowing: boolean;
}

export const followExistingComplaint = async (params: {
  authToken: string;
  complaintId: string;
}): Promise<FollowComplaintResult> => {
  const response = await fetch(`/api/complaints/${encodeURIComponent(params.complaintId)}/follow`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.authToken}`
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || 'Unable to follow this complaint right now.');
  }
  return data as FollowComplaintResult;
};

/**
 * Calls server-side dual-issue image analysis. Never fabricates mock results on failure.
 */
export const analyzeMultiIssueReport = async (
  images: string[],
  description: string
): Promise<MultiIssueAnalysisResult> => {
  const optimizedImages = await optimizeImageList(images, 1, 768, 0.72);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 24000);

  let response: Response;
  try {
    response = await fetch('/api/analyze-multi-issue', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        images: optimizedImages,
        description
      }),
      signal: controller.signal
    });
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err?.name === 'AbortError') {
      throw new VerificationRequestError('Dual-issue analysis timed out. Please try again.', 504, true);
    }
    throw new VerificationRequestError('Unable to reach the analysis service. Please try again.', 503, true);
  } finally {
    clearTimeout(timeoutId);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.issueA || !data?.issueB) {
    throw new VerificationRequestError(
      data?.error || 'Unable to analyze dual issues right now. Please try again.',
      response.status,
      data?.retryable !== false
    );
  }

  return data as MultiIssueAnalysisResult;
};
