import { Report, Category, ReportMode, ReportStatus } from './types';
import { getSewageFallbackImage } from './utils/demoImages';

export const SAMPLE_CIVIC_REPORTS: Report[] = [
  {
    id: "CIVIC-TN-8401",
    mode: ReportMode.INFRASTRUCTURE,
    category: Category.ROAD,
    description: "Deep crater potholes and fractured asphalt on Arterial Highway approach corridor causing vehicular collision risk for commuter buses and two-wheelers.",
    images: [
      "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=800&auto=format&fit=crop&q=80"
    ],
    location: {
      latitude: 10.3673,
      longitude: 77.9803,
      manualAddress: "Palani Highway Corridor, Dindigul Central Junction, Dindigul - 624001",
    },
    status: ReportStatus.ESCALATED,
    // Created 8 days ago to trigger the 7-day statutory escalation badge
    timestamp: Date.now() - (8 * 24 * 60 * 60 * 1000),
    aiAnalysis: "Severe Class-IV crater potholes detected with asphalt disintegration. Cross-sectional hazard width ~1.2m, depth ~14cm. Poses acute rollover hazard for commuter two-wheelers and bus axles. Statutory 7-day repair window has elapsed without remediation.",
    urgencyLevel: 'CRITICAL',
    environmentalImpact: {
      wastedResources: "High vehicle suspension damage index & 22% fuel surge due to forced braking",
      safetyRiskScore: 92,
    },
    escalationReason: "Statutory 7-day municipal maintenance mandate breached without asphalt remediation. Escalated to Collectorate vigilance.",
    escalatedTimestamp: Date.now() - (1 * 24 * 60 * 60 * 1000),
    detectedIssue: "Highway asphalt cratering & road surface cavitation",
    department: {
      name: "PWD & Highways / Municipal Engineering Cell",
      code: "PWD-HW-DIV-01",
      email: "pwd.engineering.roads@municipal.gov.in",
      designation: "Assistant Executive Engineer (AEE) - Highways & Roads Section",
      jurisdiction: "Highways Division • District Administration",
    },
    reporterName: "Citizen Reporter",
  },
  {
    id: "CIVIC-TN-8402",
    mode: ReportMode.INFRASTRUCTURE,
    category: Category.SEWAGE,
    description: "Sub-surface drainage chamber overflow and wastewater stagnation near Residential Ward Utilities & main transit road.",
    images: [
      getSewageFallbackImage()
    ],
    location: {
      latitude: 10.3621,
      longitude: 77.9745,
      manualAddress: "Main Bazaar Road & Drainage Chamber Line, Dindigul Municipal Ward 04",
    },
    status: ReportStatus.IN_PROGRESS,
    timestamp: Date.now() - (3 * 24 * 60 * 60 * 1000),
    aiAnalysis: "Wastewater surface pooling detected over 35 sq. meters with active biological pathogen risk. Drain discharge velocity obstructed by silt deposition. Assigned to Municipal Corporation Sanitation Engineer.",
    urgencyLevel: 'High',
    environmentalImpact: {
      wastedResources: "Groundwater contamination vector & vector-borne disease zone",
      safetyRiskScore: 78,
    },
    detectedIssue: "Sanitary sewer backflow and blockage",
    department: {
      name: "Public Health, Water Works & Sanitation Department",
      code: "CIVIC-SEWAGE-DIV-03",
      email: "sewage.drainage.maintenance@municipal.gov.in",
      designation: "Sanitary Inspector & Public Health Officer",
      jurisdiction: "Municipal Corporation / Town Panchayat Sanitation Wing",
    },
    reporterName: "Citizen Reporter",
  },
  {
    id: "CIVIC-TN-8403",
    mode: ReportMode.INFRASTRUCTURE,
    category: Category.LAMP,
    description: "Twin-bracket sodium street lamp failure on Public Transit Avenue & Market Junction causing night dark spots.",
    images: [
      "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=800&auto=format&fit=crop&q=80"
    ],
    location: {
      latitude: 10.3705,
      longitude: 77.9852,
      manualAddress: "Station Road & Cross Commercial Street, Dindigul - 624003",
    },
    status: ReportStatus.VERIFIED,
    timestamp: Date.now() - (1 * 24 * 60 * 60 * 1000),
    aiAnalysis: "Zero lumen illumination recorded on street luminaire pole #TN-LMP-44. Suspected underground cable rupture or capacitor failure. Pedestrian security vulnerability flagged for evening commuter movement.",
    urgencyLevel: 'Medium',
    environmentalImpact: {
      wastedResources: "Public safety visibility hazard (0.4 Lux vs 20 Lux standard)",
      safetyRiskScore: 65,
    },
    detectedIssue: "Luminaire ballast failure & dark zone hazard",
    department: {
      name: "TANGEDCO / Municipal Street Lighting Wing",
      code: "ELEC-LIGHT-DIV-02",
      email: "streetlights.electrical@municipal.gov.in",
      designation: "Assistant Engineer (AE - Electrical), Municipal Sub-Station",
      jurisdiction: "Electrical Distribution Division • Municipal Corporation",
    },
    reporterName: "Citizen Reporter",
  },
  {
    id: "MG-PVT-5821",
    mode: ReportMode.INFRASTRUCTURE,
    category: Category.WATER_TANK,
    description: "[Munic Guard Private Softphone Booking via *MG-100# / 1800-MUNIC-GD] Caller: +91 94432 10984. Voice Dispatch: 'Village drinking water distribution pipeline burst near Gram Panchayat bus stop. Potable water flooding rural approach corridor.' Ext Path: Ext 104 (Water Works) -> PIN: 624002#.",
    images: [
      "https://images.unsplash.com/photo-1584467735871-8e85353a8413?w=800&auto=format&fit=crop&q=80"
    ],
    location: {
      latitude: 10.3750,
      longitude: 78.0120,
      manualAddress: "Natham Road Gram Panchayat, Dindigul Rural Block - 624002",
    },
    status: ReportStatus.VERIFIED,
    timestamp: Date.now() - (2 * 24 * 60 * 60 * 1000),
    aiAnalysis: "Registered via Munic Guard Proprietary Telephony & Softphone (*MG-100#). Caller DTMF sequence verified: Water Works category selected. Postal pincode 624002 matched to Natham Road Gram Panchayat. Statutory 7-day docket generated for Municipal Water Engineering Wing.",
    urgencyLevel: 'High',
    environmentalImpact: {
      wastedResources: "Estimated 1,400 liters/hour potable water loss & dirt road erosion",
      safetyRiskScore: 76,
    },
    detectedIssue: "Gram Panchayat overhead tank pipeline rupture",
    department: {
      name: "Water Supply & Municipal Sanitation Wing",
      code: "MG-WAT-DIV-04",
      email: "watersupply.engineering@municipal.gov.in",
      designation: "Assistant Executive Engineer (AEE - Water Cell)",
      jurisdiction: "Municipal Water Supply & Drainage Division",
    },
    reporterName: "Private Dial Caller (..0984)",
    bookingSource: 'IVR_BUTTON_PHONE',
    callerPhoneNumber: '+91 94432 10984',
    ivrDocketNumber: 'MG-PVT-5821',
    dialpadTrail: '*MG-100# -> Ext 104 (Water) -> 624002#',
  }
];

// Backwards compatibility alias
export const SAMPLE_COLLEGE_REPORTS = SAMPLE_CIVIC_REPORTS;
