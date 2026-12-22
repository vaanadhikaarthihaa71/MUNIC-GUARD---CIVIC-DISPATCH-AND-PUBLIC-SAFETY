import { Report, Category } from '../types';

export interface PreparedMail {
  to: string;
  cc: string;
  subject: string;
  body: string;
  mailtoUrl: string;
  departmentName: string;
  departmentCode: string;
  badgeLabel: string;
  badgeColor: string;
  specificIssueName: string;
}

function getJurisdictionBlock(manualAddress?: string, lat?: number, lng?: number): string {
  if (!manualAddress && !lat) return "";
  const lower = (manualAddress || "").toLowerCase();
  
  // Dindigul District
  if (lower.includes("dindigul") || (lat && lat >= 10.1 && lat <= 10.65 && lng && lng >= 77.6 && lng <= 78.25)) {
    return `\n- Apex District Jurisdiction: Dindigul District Administration (Collectorate Complex, Dindigul - 624004)
- Revenue Division: Dindigul Revenue Division (RDO & Sub-Divisional Magistrate)
- Administrative Sub-Division: Dindigul Municipal Corporation & Taluk Civic Cell
- Field Engineering: PWD & Municipal Works Division, Dindigul`;
  }
  
  // Tiruchirappalli District
  if (lower.includes("trichy") || lower.includes("tiruchirappalli") || lower.includes("samayapuram")) {
    return `\n- Apex District Jurisdiction: Tiruchirappalli (Trichy) District Administration (Collectorate Complex, Cantonment)
- Revenue Division: Tiruchirappalli / Lalgudi Revenue Division (RDO)
- Administrative Sub-Division: Municipal Corporation / Taluk Civic Section
- Field Engineering: PWD & Highways / Municipal Civic Maintenance Cell`;
  }

  // Madurai District
  if (lower.includes("madurai")) {
    return `\n- Apex District Jurisdiction: Madurai District Administration (District Collectorate, Madurai)
- Revenue Division: Madurai Revenue Division & Municipal Corporation
- Administrative Sub-Division: Madurai Central / South Taluk
- Field Engineering: Madurai Corporation Works & Public Health Department`;
  }

  // Chennai
  if (lower.includes("chennai")) {
    return `\n- Apex District Jurisdiction: Greater Chennai Corporation (GCC) & Chennai Collectorate
- Revenue Division: GCC Regional Deputy Commissioner Office
- Administrative Sub-Division: GCC Zonal Ward Office
- Field Engineering: GCC Bus Route Roads & Public Works`;
  }

  return `\n- Apex District Jurisdiction: District Collectorate & Municipal Administration
- Revenue Division: Regional Revenue Divisional Office (RDO)
- Administrative Sub-Division: Local Municipal Corporation / Town Panchayat Ward
- Field Engineering: PWD & Municipal Engineering Works Department`;
}

export function generateDepartmentMail(report: Report, escReason?: string): PreparedMail {
  const isEscalation = Boolean(escReason && escReason.trim().length > 0);
  const days = Math.floor((Date.now() - report.timestamp) / (1000 * 60 * 60 * 24));
  const jurisdictionBlock = getJurisdictionBlock(report.location.manualAddress, report.location.latitude, report.location.longitude);
  
  const mapLink = report.location.latitude && report.location.longitude 
    ? `https://www.google.com/maps?q=${report.location.latitude},${report.location.longitude}`
    : 'GPS location coordinates registered';

  // 1. Potholes / damaged roads -> PWD / Municipal Engineering Department
  if (report.category === Category.ROAD) {
    const to = report.department?.email || "pwd.engineering.roads@municipal.gov.in";
    const cc = "municipal-commissioner@city.gov.in, pwd-superintending@state.gov.in";
    const subject = isEscalation
      ? `[ESCALATION - PWD ROAD NEGLIGENCE] Potholes & Damaged Road Hazard - Case #${report.id}`
      : `[URGENT ROAD REPAIR - PWD] Potholes / Damaged Road Grievance - Case #${report.id}`;

    const body = isEscalation
      ? `To: Superintending Engineer & Vigilance Officer, PWD / Municipal Engineering Department
CC: Municipal Commissioner, Public Grievance Directorate

CASE REFERENCE: #${report.id}
SUBJECT: STATUTORY 7-DAY ESCALATION FOR ROAD DAMAGE / POTHOLE NEGLIGENCE

This is a formal statutory notice regarding an unresolved road hazard under the direct jurisdiction of the PWD / Municipal Engineering Department.

INCIDENT & LOCATION DETAILS:
- Department: PWD / Municipal Engineering Department
- Issue Type: Potholes / Damaged Road Surface
- Specific Defect: ${report.detectedIssue || report.description || 'Hazardous road potholes and fractured asphalt'}
- Location Address: ${report.location.manualAddress}${jurisdictionBlock}
- GPS Coordinates: ${report.location.latitude || 'N/A'}, ${report.location.longitude || 'N/A'}
- Google Maps Link: ${mapLink}
- Days Pending: ${days} days (Exceeded 7-day municipal repair statute)

CITIZEN'S TESTIMONY OF NEGLIGENCE:
"${escReason}"

AI FORENSIC EVIDENCE SUMMARY:
"${report.aiAnalysis || 'Pothole impact risk verified by AI visual inspection.'}"

STATUTORY ENFORCEMENT:
The local PWD road maintenance division failed to execute asphalt filling/resurfacing within the mandatory 7-day statute. This case is escalated for immediate site inspection, contractor penalization, and emergency road restoration to prevent traffic fatalities.

Reported via Munic Guard Civic AI Dispatch System`
      : `To: Executive Engineer / Assistant Engineers
Department: PWD / Municipal Engineering Department
Official Grievance Desk: ${to}

GRIEVANCE FILING ID: #${report.id}
SUBJECT: URGENT PUBLIC ROAD REPAIR DEMAND - POTHOLES / DAMAGED ROAD

Sir/Madam,

This official complaint is lodged with the PWD / Municipal Engineering Department regarding hazardous road condition requiring priority asphalt remediation.

1. DEFECT CLASSIFICATION:
- Responsible Department: PWD / Municipal Engineering Department
- Category: Potholes / Damaged Road
- Specific Issue: ${report.detectedIssue || report.description || 'Deep potholes / damaged bitumen paving'}
- Risk Assessment: ${report.urgencyLevel || 'High'} Urgency
- Resource/Impact: ${report.environmentalImpact?.wastedResources || 'Road foundation damage & vehicular wear'}
- Safety Risk Score: ${report.environmentalImpact?.safetyRiskScore || 80}/100

2. JURISDICTION & LOCATION:
- Site Address: ${report.location.manualAddress}${jurisdictionBlock}
- GPS Coordinates: ${report.location.latitude || 'N/A'}, ${report.location.longitude || 'N/A'}
- Navigation Link: ${mapLink}

3. AI VISUAL INSPECTION REPORT:
"${report.aiAnalysis || 'Visual evidence confirms severe tarmac degradation and uneven road surface.'}"

4. CITIZEN GRIEVANCE STATEMENT:
"${report.description || 'Damaged road surface posing serious threat to commuters and vehicles.'}"

5. STATUTORY REMEDIATION WINDOW:
Under the Municipal Civic Charter, PWD / Municipal Engineering Department teams are mandated to inspect the location and complete patching within 7 days.

Case Digital Evidence Link: ${typeof window !== 'undefined' ? window.location.origin : ''}#view-${report.id}

Respectfully submitted,
Civic Public Grievance Dispatch Platform`;

    return {
      to,
      cc,
      subject,
      body,
      mailtoUrl: `mailto:${to}?cc=${encodeURIComponent(cc)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
      departmentName: "PWD / Municipal Engineering Department",
      departmentCode: "PWD_ROADS",
      badgeLabel: "PWD Roads",
      badgeColor: "bg-slate-800 text-slate-100",
      specificIssueName: "Potholes / damaged roads"
    };
  }

  // 2. Sewage overflow -> Municipal Sewerage Department / Local Body
  if (report.category === Category.SEWAGE) {
    const to = report.department?.email || "sewerage.sanitation@municipal.gov.in";
    const cc = "health-officer@localbody.gov.in, municipal-commissioner@city.gov.in";
    const subject = isEscalation
      ? `[ESCALATION - LOCAL BODY SEWERAGE] Unresolved Sewage Overflow & Biohazard - Case #${report.id}`
      : `[BIOHAZARD SANITATION - SEWERAGE BOARD] Sewage Overflow & Drainage Contamination - Case #${report.id}`;

    const body = isEscalation
      ? `To: Director of Public Health & Chief Sanitation Officer
Department: Municipal Sewerage Department / Local Body
CC: Municipal Commissioner, Environmental Health Directorate

CASE REFERENCE: #${report.id}
SUBJECT: STATUTORY 7-DAY ESCALATION FOR SEWAGE OVERFLOW & HEALTH HAZARD

This is an urgent public health escalation concerning persistent sewage overflow that the Municipal Sewerage Department / Local Body has failed to remedy within the statutory 7-day period.

INCIDENT & SANITATION DETAILS:
- Department: Municipal Sewerage Department / Local Body
- Issue Type: Sewage Overflow / Blocked Drainage Network
- Specific Contamination: ${report.detectedIssue || report.description || 'Raw effluent overflow from manhole onto public thoroughfare'}
- Location Address: ${report.location.manualAddress}
- GPS Coordinates: ${report.location.latitude || 'N/A'}, ${report.location.longitude || 'N/A'}
- Google Maps Link: ${mapLink}
- Days Pending: ${days} days (Critical Public Health Hazard)

CITIZEN'S TESTIMONY OF NEGLIGENCE:
"${escReason}"

AI FORENSIC HEALTH AUDIT:
"${report.aiAnalysis || 'Active sewage spill verified. Severe biohazard and disease vector breeding risk.'}"

STATUTORY ENFORCEMENT:
The local sanitary body's failure to dispatch vacuum jetting and de-silting machines violates Public Health & Sanitation Acts. Immediate deployment of suction tankers, de-clogging, and chemical lime disinfection is hereby demanded.

Reported via Munic Guard Civic AI Dispatch System`
      : `To: Chief Sanitation Officer / Drainage Engineer
Department: Municipal Sewerage Department / Local Body
Official Sanitation Desk: ${to}

GRIEVANCE FILING ID: #${report.id}
SUBJECT: URGENT CITIZEN INTIMATION - SEWAGE OVERFLOW & PUBLIC DRAINAGE REPAIR

Sir/Madam,

This urgent sanitation notice is submitted to the Municipal Sewerage Department / Local Body concerning an active sewage overflow posing severe public hygiene risks.

1. DEFECT CLASSIFICATION:
- Responsible Department: Municipal Sewerage Department / Local Body
- Category: Sewage Overflow / Drainage Contamination
- Specific Issue: ${report.detectedIssue || report.description || 'Overflowing manhole / sewage canal blockage'}
- Risk Level: ${report.urgencyLevel || 'CRITICAL'} (Biohazard Outbreak Risk)
- Public Hazard: Water-borne contamination, foul odor, vector breeding (dengue/malaria)
- Safety Risk Score: ${report.environmentalImpact?.safetyRiskScore || 85}/100

2. JURISDICTION & LOCATION:
- Site Address: ${report.location.manualAddress}${jurisdictionBlock}
- GPS Coordinates: ${report.location.latitude || 'N/A'}, ${report.location.longitude || 'N/A'}
- Navigation Link: ${mapLink}

3. AI VISUAL INSPECTION REPORT:
"${report.aiAnalysis || 'Visual inspection confirms effluent overflow and standing blackwater on public pavement.'}"

4. CITIZEN GRIEVANCE STATEMENT:
"${report.description || 'Raw sewage flowing on public path creating unbearable stench and health hazard.'}"

5. STATUTORY SANITATION ACTION REQUIRED:
- Dispatch mechanized suction tanker / de-silting super-sucker machine.
- Clear underground pipeline obstructions.
- Disinfect contaminated roadway with bleaching powder and lime spray within 24-48 hours.

Case Digital Evidence Link: ${typeof window !== 'undefined' ? window.location.origin : ''}#view-${report.id}

Respectfully submitted,
Civic Public Grievance Dispatch Platform`;

    return {
      to,
      cc,
      subject,
      body,
      mailtoUrl: `mailto:${to}?cc=${encodeURIComponent(cc)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
      departmentName: "Municipal Sewerage Department / Local Body",
      departmentCode: "SEWERAGE_LOCAL_BODY",
      badgeLabel: "Municipal Sewerage",
      badgeColor: "bg-teal-700 text-teal-100",
      specificIssueName: "Sewage overflow"
    };
  }

  // 3. Streetlight not working -> Municipal Corporation / Panchayat / Electricity Authority
  if (report.category === Category.LAMP) {
    const to = report.department?.email || "electricity.panchayat@municipal.gov.in";
    const cc = "panchayat-president@localbody.gov.in, electricity-grid@state.gov.in";
    const subject = isEscalation
      ? `[ESCALATION - PANCHAYAT / ELECTRICITY] Streetlight Outage & Women's Night Safety Hazard - Case #${report.id}`
      : `[PUBLIC LIGHTING GRID - PANCHAYAT / ELECTRICITY AUTHORITY] Streetlight Not Working - Case #${report.id}`;

    const body = isEscalation
      ? `To: Assistant Executive Electrical Inspector & Panchayat President
Department: Municipal Corporation / Panchayat / Electricity Authority
CC: City Police Control Room, Women's Safety Cell

CASE REFERENCE: #${report.id}
SUBJECT: STATUTORY 7-DAY ESCALATION FOR UNRESOLVED STREETLIGHT OUTAGE

This formal escalation is filed against the Municipal Corporation / Panchayat / Electricity Authority for failing to repair broken streetlights within the 7-day civic deadline.

INCIDENT & PUBLIC SAFETY DETAILS:
- Department: Municipal Corporation / Panchayat / Electricity Authority
- Issue Type: Streetlight Not Working / Dark Stretch
- Specific Hazard: ${report.detectedIssue || report.description || 'Non-functional street illumination creating pitch-black hazard zone'}
- Location Address: ${report.location.manualAddress}
- GPS Coordinates: ${report.location.latitude || 'N/A'}, ${report.location.longitude || 'N/A'}
- Google Maps Link: ${mapLink}
- Days Pending: ${days} days (Compromised Night Safety)

CITIZEN'S TESTIMONY OF NEGLIGENCE:
"${escReason}"

AI FORENSIC AUDIT:
"${report.aiAnalysis || 'Visual inspection verified unlit lamppost fixture and dark pedestrian zone.'}"

STATUTORY ENFORCEMENT:
Unlit public streets present an acute safety and security risk, particularly for women, senior citizens, and pedestrians at night. The Electricity Authority and Panchayat are instructed to immediately deploy linesmen for luminaire replacement and power supply restoration.

Reported via Munic Guard Civic AI Dispatch System`
      : `To: Assistant Electrical Inspector / Public Lighting Officer
Department: Municipal Corporation / Panchayat / Electricity Authority
Official Electrical Desk: ${to}

GRIEVANCE FILING ID: #${report.id}
SUBJECT: URGENT PUBLIC LIGHTING NOTICE - STREETLIGHT NOT WORKING / DARK ZONE

Sir/Madam,

This official complaint is lodged with the Municipal Corporation / Panchayat / Electricity Authority regarding non-functioning public street lighting.

1. DEFECT CLASSIFICATION:
- Responsible Department: Municipal Corporation / Panchayat / Electricity Authority
- Category: Streetlight Not Working / Public Lighting Malfunction
- Specific Issue: ${report.detectedIssue || report.description || 'Dead street lamp / broken luminaire fixture'}
- Risk Level: ${report.urgencyLevel || 'Medium'}
- Public Hazard: Pitch dark stretch, women's safety risk, pedestrian trip hazards, anti-social activity
- Safety Risk Score: ${report.environmentalImpact?.safetyRiskScore || 70}/100

2. JURISDICTION & LOCATION:
- Site Address: ${report.location.manualAddress}${jurisdictionBlock}
- GPS Coordinates: ${report.location.latitude || 'N/A'}, ${report.location.longitude || 'N/A'}
- Navigation Link: ${mapLink}

3. AI VISUAL INSPECTION REPORT:
"${report.aiAnalysis || 'Visual evidence confirms inactive or physically damaged street lighting fixture.'}"

4. CITIZEN GRIEVANCE STATEMENT:
"${report.description || 'Streetlight has been out of service, leaving the road in complete darkness.'}"

5. ACTION REQUIRED BY ELECTRICITY AUTHORITY / PANCHAYAT:
- Inspect luminaire fixture, LED driver, and overhead power cables.
- Replace burnt bulb/fitting within 48 hours to restore nocturnal safety.
- Verify timer control and feeder switch operation.

Case Digital Evidence Link: ${typeof window !== 'undefined' ? window.location.origin : ''}#view-${report.id}

Respectfully submitted,
Civic Public Grievance Dispatch Platform`;

    return {
      to,
      cc,
      subject,
      body,
      mailtoUrl: `mailto:${to}?cc=${encodeURIComponent(cc)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
      departmentName: "Municipal Corporation / Panchayat / Electricity Authority",
      departmentCode: "ELECTRICITY_PANCHAYAT",
      badgeLabel: "Electricity Authority",
      badgeColor: "bg-amber-600 text-amber-100",
      specificIssueName: "Streetlight not working"
    };
  }

  // Fallback for other issues
  const to = report.department?.email || "municipal-office@city.gov.in";
  const cc = "grievance-director@city.gov.in";
  const deptName = report.department?.name || "Municipal Corporation Grievance Cell";
  const subject = isEscalation
    ? `[ESCALATION] Official Notice of Negligence - ${report.category} #${report.id}`
    : `[OFFICIAL GRIEVANCE] Action Required: ${report.category} - #${report.id}`;

  const body = `To: ${report.department?.designation || 'Civic Authority'}
Department: ${deptName}
Official Email: ${to}

CASE ID: #${report.id}
CATEGORY: ${report.category}
LOCATION: ${report.location.manualAddress}
COORDINATES: ${report.location.latitude || 'N/A'}, ${report.location.longitude || 'N/A'}
MAP LINK: ${mapLink}

AI ANALYSIS:
"${report.aiAnalysis || 'Civic infrastructure defect documented.'}"

CITIZEN STATEMENT:
"${report.description}"

${isEscalation ? `REASON FOR ESCALATION: "${escReason}"` : 'Please inspect and initiate repairs under civic service charter.'}

Reported via Munic Guard Civic AI Dispatch System`;

  return {
    to,
    cc,
    subject,
    body,
    mailtoUrl: `mailto:${to}?cc=${encodeURIComponent(cc)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
    departmentName: deptName,
    departmentCode: report.department?.code || "MUNICIPAL_OFFICE",
    badgeLabel: "Municipal Office",
    badgeColor: "bg-indigo-700 text-indigo-100",
    specificIssueName: report.category
  };
}
