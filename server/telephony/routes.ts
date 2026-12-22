/**
 * server/telephony/routes.ts
 *
 * Express Routes for Munic Guard Dedicated Phone Number Provisioning & IVR
 * All direct Twilio API logic is delegated to ./provider.js.
 */

import crypto from 'crypto';
import express from 'express';
import { telephonyDb } from './db';
import { DepartmentInfo } from './types';
import { requireAdmin } from '../auth';
import {
  isMockModeEnabled,
  validateTwilioEnv,
  checkTwilioAccountStatus,
  inspectExistingAccountNumbers,
  assignExistingNumberToMunicGuard,
  searchAvailableLocalNumbers,
  purchaseMunicGuardNumber,
  updateMunicGuardWebhook,
  releaseMunicGuardNumber,
  generateIncomingTwiML,
  generateMenuSelectionTwiML,
  generateRecordingCompleteTwiML
} from './provider.js';

export const telephonyRouter = express.Router();

const getWebhookBaseUrl = (req: express.Request): string => {
  if (process.env.WEBHOOK_BASE_URL) {
    return process.env.WEBHOOK_BASE_URL.replace(/\/$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
};

const getDepartment = (category: string, mode: string): DepartmentInfo => {
  if (mode === 'Public Safety' || category.includes('Safety')) {
    return {
      name: 'Law Enforcement & Police Dispatch Bureau',
      code: 'POLICE_DISPATCH',
      email: 'police-dispatch@city.gov.in',
      designation: 'Station House Officer / City Crime Control Room',
      jurisdiction: 'Public Safety, CCTV Evidence, Law & Order'
    };
  }

  if (category.includes('Emergency')) {
    return {
      name: 'Munic Guard Emergency Response & Disaster Command',
      code: 'EMERGENCY_DISPATCH',
      email: 'emergency-sos@city.gov.in',
      designation: 'Emergency Operations Director / 112 Liaison',
      jurisdiction: 'Immediate Public Danger, Critical Incidents, SOS Dispatch'
    };
  }

  return {
    name: 'Municipal Engineering & Civic Grievance Authority',
    code: 'MUNICIPAL_GENERAL',
    email: 'civic-helpline@municipal.gov.in',
    designation: 'Superintending Engineer & Public Grievance Officer',
    jurisdiction: 'Roads, Streetlights, Water Pipelines, Sewage Infrastructure'
  };
};

// 0. STARTUP CHECK: Validates env vars & calls client.api.accounts(ACCOUNT_SID).fetch()
telephonyRouter.get('/startup-check', requireAdmin, async (_req, res) => {
  try {
    const accountCheck = await checkTwilioAccountStatus();
    const activeNumber = telephonyDb.getActiveNumber();
    const history = telephonyDb.getAllNumbers();

    res.json({
      ...accountCheck,
      activeNumber,
      history
    });
  } catch (err: any) {
    res.status(500).json({
      ok: false,
      mockMode: isMockModeEnabled(),
      env: validateTwilioEnv(),
      error: err?.message || 'Failed to verify Twilio account status.'
    });
  }
});

// 1. Telephony Status & Settings
telephonyRouter.get('/status', requireAdmin, (req, res) => {
  const mockMode = isMockModeEnabled();
  const env = validateTwilioEnv();
  const activeNumber = telephonyDb.getActiveNumber();
  const webhookBaseUrl = getWebhookBaseUrl(req);

  res.json({
    mode: mockMode ? 'mock' : 'live',
    providerName: mockMode ? 'Mock Mode (Simulated Twilio)' : 'Twilio API Key Provider',
    hasCredentials: env.valid,
    env,
    activeNumber,
    webhookBaseUrl,
    voiceWebhookUrl: `${webhookBaseUrl}/api/telephony/voice/incoming`,
    statusCallbackUrl: `${webhookBaseUrl}/api/telephony/voice/status`
  });
});

// 2. Get Active Number & Number History from SQLite
telephonyRouter.get('/number', requireAdmin, (_req, res) => {
  const number = telephonyDb.getActiveNumber();
  const history = telephonyDb.getAllNumbers();
  res.json({ number, history });
});

// 3. STEP 2a-2c: "Get Munic Guard Number" workflow
//    a. Lists numbers on the Twilio account. If friendlyName === "Munic Guard" exists, saves/returns it and STOPS.
//    b. Else if any other number exists (e.g., trial number), returns it to offer "Use this number for Munic Guard".
//    c. Else searches available voice-capable local numbers for the selected country (limit 5).
telephonyRouter.post('/number/inspect', requireAdmin, async (req, res) => {
  try {
    const country = String(req.body.country || 'US').toUpperCase();
    const localActive = telephonyDb.getActiveNumber();

    // Inspect existing numbers on the Twilio account (or local SQLite in MOCK_MODE)
    const { municGuardNumber, otherNumbers } = await inspectExistingAccountNumbers(localActive);

    // 2a. Found an existing "Munic Guard" number on Twilio -> sync to SQLite and stop!
    if (municGuardNumber) {
      const syncedRecord = {
        id: localActive?.id || `NUM_${Date.now()}`,
        provider: isMockModeEnabled() ? ('mock' as const) : ('twilio' as const),
        phoneNumber: municGuardNumber.phoneNumber,
        country: localActive?.country || country,
        status: 'active' as const,
        purchasedAt: localActive?.purchasedAt || Date.now(),
        providerNumberId: municGuardNumber.sid,
        isMock: isMockModeEnabled(),
        capabilities: municGuardNumber.capabilities,
        voiceUrl: municGuardNumber.voiceUrl || ''
      };
      telephonyDb.saveNumber(syncedRecord);

      return res.json({
        outcome: 'found_munic_guard',
        message: 'Found an existing "Munic Guard" number on your account. No duplicate number will be purchased.',
        number: syncedRecord
      });
    }

    // 2b. Found other existing numbers (e.g. a Twilio trial number) -> offer to reuse
    if (otherNumbers.length > 0) {
      return res.json({
        outcome: 'found_other_numbers',
        message: 'Your Twilio account already has an existing phone number. You can use it for Munic Guard instead of buying a second number.',
        otherNumbers
      });
    }

    // 2c. No numbers on account yet -> search available voice-capable local numbers (limit 5)
    const available = await searchAvailableLocalNumbers(country);
    return res.json({
      outcome: 'available_numbers',
      country,
      numbers: available
    });
  } catch (err: any) {
    res.status(err?.statusCode || 500).json({
      error: err?.message || 'Failed to inspect or search Twilio phone numbers.'
    });
  }
});

// 4. STEP 2b Action: "Use this number for Munic Guard" (updates friendlyName on existing number)
telephonyRouter.post('/number/adopt', requireAdmin, async (req, res) => {
  try {
    const { sid, country = 'US', voiceUrl = '' } = req.body;
    if (!sid) {
      return res.status(400).json({ error: 'Number SID is required to adopt an existing number.' });
    }

    const existingActive = telephonyDb.getActiveNumber();
    if (existingActive && existingActive.providerNumberId !== sid) {
      return res.status(400).json({
        error: `Munic Guard already has an active number (${existingActive.phoneNumber}). Release it first to prevent duplicates.`
      });
    }

    const updated = await assignExistingNumberToMunicGuard(sid, voiceUrl);

    const record = {
      id: `NUM_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      provider: isMockModeEnabled() ? ('mock' as const) : ('twilio' as const),
      phoneNumber: updated.phoneNumber,
      country,
      status: 'active' as const,
      purchasedAt: Date.now(),
      providerNumberId: updated.sid,
      isMock: isMockModeEnabled(),
      capabilities: updated.capabilities,
      voiceUrl: updated.voiceUrl || ''
    };

    telephonyDb.saveNumber(record);

    res.json({
      success: true,
      message: `Existing number ${record.phoneNumber} is now assigned to Munic Guard.`,
      number: record
    });
  } catch (err: any) {
    res.status(err?.statusCode || 500).json({
      error: err?.message || 'Failed to assign existing number to Munic Guard.'
    });
  }
});

// 5. Direct Search Available Numbers (if user switches country while searching)
telephonyRouter.post('/number/search', requireAdmin, async (req, res) => {
  try {
    const country = String(req.body.country || 'US').toUpperCase();
    const numbers = await searchAvailableLocalNumbers(country);
    res.json({ numbers, country });
  } catch (err: any) {
    res.status(err?.statusCode || 500).json({
      error: err?.message || 'Failed to search available phone numbers.'
    });
  }
});

// 6. STEP 2d & 2e: Purchase / Provision Dedicated Number and Save to SQLite
telephonyRouter.post('/number/purchase', requireAdmin, async (req, res) => {
  try {
    const { phoneNumber, country = 'US', voiceUrl = '' } = req.body;
    if (!phoneNumber) {
      return res.status(400).json({ error: 'Phone number is required.' });
    }

    // Rule: Prevent duplicate active numbers
    const existingActive = telephonyDb.getActiveNumber();
    if (existingActive) {
      return res.status(400).json({
        error: `An active Munic Guard number (${existingActive.phoneNumber}) already exists. Release it before buying another.`
      });
    }

    const result = await purchaseMunicGuardNumber(phoneNumber, voiceUrl);

    const record = {
      id: `NUM_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      provider: isMockModeEnabled() ? ('mock' as const) : ('twilio' as const),
      phoneNumber: result.phoneNumber,
      country,
      status: 'active' as const,
      purchasedAt: result.purchasedAt || Date.now(),
      providerNumberId: result.sid,
      isMock: isMockModeEnabled(),
      capabilities: result.capabilities,
      voiceUrl: result.voiceUrl || ''
    };

    telephonyDb.saveNumber(record);

    res.json({
      success: true,
      message: `Dedicated Munic Guard number ${record.phoneNumber} provisioned successfully.`,
      number: record
    });
  } catch (err: any) {
    res.status(err?.statusCode || 500).json({
      error: err?.message || 'Failed to purchase phone number.'
    });
  }
});

// 7. STEP 5: Update optional Voice Webhook URL (HTTP POST) on the Munic Guard number
telephonyRouter.post('/number/webhook', requireAdmin, async (req, res) => {
  try {
    const { providerNumberId, voiceUrl = '' } = req.body;
    const active = telephonyDb.getActiveNumber();
    const targetSid = providerNumberId || active?.providerNumberId;

    if (!targetSid) {
      return res.status(404).json({ error: 'No active Munic Guard number found.' });
    }

    const updated = await updateMunicGuardWebhook(targetSid, voiceUrl);
    telephonyDb.updateVoiceUrl(targetSid, updated.voiceUrl);

    res.json({
      success: true,
      voiceUrl: updated.voiceUrl,
      message: updated.voiceUrl
        ? `Voice webhook URL updated to ${updated.voiceUrl} (HTTP POST).`
        : 'Voice webhook URL cleared.'
    });
  } catch (err: any) {
    res.status(err?.statusCode || 500).json({
      error: err?.message || 'Failed to update Voice webhook URL.'
    });
  }
});

// 8. STEP 4: Release ONLY the number named "Munic Guard" and mark it released in SQLite
telephonyRouter.post('/number/release', requireAdmin, async (req, res) => {
  try {
    const { providerNumberId } = req.body;
    if (!providerNumberId) {
      return res.status(400).json({ error: 'providerNumberId is required.' });
    }

    const active = telephonyDb.getActiveNumber();
    if (!active || active.providerNumberId !== providerNumberId) {
      return res.status(404).json({ error: 'Active Munic Guard number matching that SID was not found.' });
    }

    await releaseMunicGuardNumber(providerNumberId);
    telephonyDb.releaseNumber(providerNumberId);

    res.json({
      success: true,
      message: `Munic Guard number ${active.phoneNumber} has been released and marked released in SQLite.`
    });
  } catch (err: any) {
    res.status(err?.statusCode || 500).json({
      error: err?.message || 'Failed to release number.'
    });
  }
});

// 9. Incoming Voice Call Webhook
telephonyRouter.post('/voice/incoming', (req, res) => {
  const callSid = req.body.CallSid || `CALL_${Date.now()}`;
  const fromNumber = req.body.From || req.body.Caller || 'Unknown Caller';
  const toNumber = req.body.To || req.body.Called || '';

  telephonyDb.createCallLog({
    id: `CL_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    callSid,
    fromNumber,
    toNumber,
    direction: 'inbound',
    status: 'in-progress',
    duration: 0,
    category: 'General',
    priority: 'Normal',
    createdAt: Date.now()
  });

  const twiml = generateIncomingTwiML(getWebhookBaseUrl(req));
  res.type('text/xml').send(twiml);
});

// 10. DTMF Keypad Selection Webhook
telephonyRouter.post('/voice/gather', (req, res) => {
  const digits = req.body.Digits || req.body.digit || '1';
  const callSid = req.body.CallSid || `CALL_${Date.now()}`;
  const fromNumber = req.body.From || req.body.Caller || '';

  let category: 'Municipal Problem' | 'Public Safety' | 'Emergency Assistance' | 'Support' = 'Municipal Problem';
  let priority: 'Normal' | 'High' | 'CRITICAL' = 'Normal';

  if (digits === '2') {
    category = 'Public Safety';
    priority = 'High';
  } else if (digits === '3') {
    category = 'Emergency Assistance';
    priority = 'CRITICAL';
  } else if (digits === '4') {
    category = 'Support';
    priority = 'Normal';
  }

  telephonyDb.updateCallLog(callSid, {
    category,
    ivrDigits: digits,
    priority,
    status: 'in-progress'
  });

  const twiml = generateMenuSelectionTwiML(digits, getWebhookBaseUrl(req), fromNumber);
  res.type('text/xml').send(twiml);
});

// 11. Recording Completed Callback Webhook
telephonyRouter.post('/voice/record-complete', async (req, res) => {
  const digit = (req.query.digit as string) || req.body.digit || '1';
  const fromNumber = (req.query.from as string) || req.body.From || req.body.Caller || 'Unknown Caller';
  const callSid = req.body.CallSid || `CALL_${Date.now()}`;
  const recordingUrl = req.body.RecordingUrl || '';
  const recordingDuration = parseInt(req.body.RecordingDuration || '25', 10);

  let categoryName = 'Municipal Problem';
  let reportCategory = 'Road/Pavement';
  let mode = 'City Repair';
  let urgencyLevel: 'Low' | 'Medium' | 'High' | 'CRITICAL' = 'Medium';
  let description = 'Voice complaint submitted via Munic Guard Virtual Helpline.';
  let priority: 'Normal' | 'High' | 'CRITICAL' = 'Normal';

  if (digit === '1') {
    categoryName = 'Municipal Problem';
    reportCategory = 'Road/Pavement';
    mode = 'City Repair';
    urgencyLevel = 'High';
    priority = 'Normal';
    description = 'Citizen telephoned Munic Guard reporting a municipal infrastructure issue.';
  } else if (digit === '2') {
    categoryName = 'Public Safety';
    reportCategory = 'Suspicious Activity';
    mode = 'Public Safety';
    urgencyLevel = 'High';
    priority = 'High';
    description = 'Citizen telephoned Munic Guard reporting a public safety issue.';
  } else if (digit === '3') {
    categoryName = 'Emergency Assistance';
    reportCategory = 'Violent Action';
    mode = 'Public Safety';
    urgencyLevel = 'CRITICAL';
    priority = 'CRITICAL';
    description = 'CRITICAL EMERGENCY: Caller requested emergency assistance via Munic Guard helpline (Option 3).';
  } else if (digit === '4') {
    categoryName = 'Support';
    reportCategory = 'Other Concern';
    mode = 'City Repair';
    urgencyLevel = 'Low';
    priority = 'Normal';
    description = 'Citizen support request logged via Munic Guard helpline.';
  }

  const docketId = `MG-TEL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const dept = getDepartment(categoryName, mode);

  telephonyDb.updateCallLog(callSid, {
    status: 'completed',
    duration: recordingDuration,
    recordingUrl,
    category: categoryName as any,
    priority,
    transcript: description
  });

  try {
    await telephonyDb.createComplaint({
      id: `COMP_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      callId: callSid,
      docketId,
      callerNumber: fromNumber,
      category: reportCategory,
      subcategory: categoryName,
      mode,
      description,
      recordingUrl,
      urgencyLevel,
      locationAddress: 'Reported via Telephony Voice Recording',
      status: 'Submitted',
      departmentCode: dept.code,
      departmentName: dept.name,
      createdAt: Date.now()
    });
  } catch (err) {
    console.error(
      '[Telephony] Failed to persist recorded call complaint to Firestore:',
      err instanceof Error ? err.message : String(err)
    );
  }

  const twiml = generateRecordingCompleteTwiML();
  res.type('text/xml').send(twiml);
});

// 12. Call Status Webhook (Hangup / Duration)
telephonyRouter.post('/voice/status', (req, res) => {
  const callSid = req.body.CallSid;
  const callDuration = parseInt(req.body.CallDuration || '0', 10);
  const callStatus = req.body.CallStatus || 'completed';

  if (callSid) {
    telephonyDb.updateCallLog(callSid, {
      status: callStatus as any,
      duration: callDuration
    });
  }

  res.type('text/xml').send('<Response/>');
});

// 13. List Call History
telephonyRouter.get('/calls', requireAdmin, (req, res) => {
  const category = req.query.category as string | undefined;
  const priority = req.query.priority as string | undefined;
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 100;

  const calls = telephonyDb.getCallLogs({ category, priority, limit });
  res.json({ calls });
});

// 14. List Complaints from Telephony
telephonyRouter.get('/complaints', requireAdmin, (_req, res) => {
  const complaints = telephonyDb.getComplaints();
  res.json({ complaints });
});

// 15. Telephony Stats
telephonyRouter.get('/stats', requireAdmin, (_req, res) => {
  const mockMode = isMockModeEnabled();
  const env = validateTwilioEnv();
  const stats = telephonyDb.getStats(
    mockMode ? 'mock' : 'live',
    mockMode ? 'Mock Mode (Simulated Twilio)' : 'Twilio API Key Provider',
    env.valid
  );
  res.json(stats);
});

// 16. Call Workflow Simulator (For Mock / Testing Mode)
telephonyRouter.post('/simulate-call', requireAdmin, async (req, res) => {
  try {
    const {
      fromNumber = '+14155550199',
      digit = '1',
      complaintCategory = 'Road/Pavement',
      voiceDescription = 'Deep road crater posing danger to commuters at Main Street.',
      location = 'Main Street Junction, Ward 14',
      recordingDuration = 24
    } = req.body;

    const callSid = `SIM_CALL_${Date.now()}`;
    const activeNumber = telephonyDb.getActiveNumber();
    const toNumber = activeNumber?.phoneNumber || 'Not Provisioned';

    let categoryName: any = 'Municipal Problem';
    let urgencyLevel: 'Low' | 'Medium' | 'High' | 'CRITICAL' = 'High';
    let priority: 'Normal' | 'High' | 'CRITICAL' = 'Normal';
    let mode = 'City Repair';

    if (digit === '2') {
      categoryName = 'Public Safety';
      mode = 'Public Safety';
      priority = 'High';
      urgencyLevel = 'High';
    } else if (digit === '3') {
      categoryName = 'Emergency Assistance';
      mode = 'Public Safety';
      priority = 'CRITICAL';
      urgencyLevel = 'CRITICAL';
    } else if (digit === '4') {
      categoryName = 'Support';
      mode = 'City Repair';
      priority = 'Normal';
      urgencyLevel = 'Low';
    }

    const docketId = `MG-TEL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const dept = getDepartment(categoryName, mode);
    const recordingUrl = '';

    telephonyDb.createCallLog({
      id: `CL_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      callSid,
      fromNumber,
      toNumber,
      direction: 'inbound',
      status: 'completed',
      duration: recordingDuration,
      recordingUrl,
      transcript: voiceDescription,
      category: categoryName,
      ivrDigits: digit,
      priority,
      createdAt: Date.now()
    });

    const complaintRecord = {
      id: `COMP_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      callId: callSid,
      docketId,
      callerNumber: fromNumber,
      category: complaintCategory,
      subcategory: categoryName,
      mode,
      description: `[Telephony IVR Call - Keypad ${digit}]: ${voiceDescription}`,
      recordingUrl,
      urgencyLevel,
      locationAddress: location,
      status: 'Submitted' as const,
      departmentCode: dept.code,
      departmentName: dept.name,
      createdAt: Date.now()
    };

    await telephonyDb.createComplaint(complaintRecord);

    res.json({
      success: true,
      message: 'Simulated call completed and logged successfully',
      callSid,
      docketId,
      complaint: complaintRecord
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to simulate call' });
  }
});
