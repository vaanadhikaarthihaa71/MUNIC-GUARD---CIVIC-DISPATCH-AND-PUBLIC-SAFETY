/**
 * server/telephony/provider.js
 *
 * Dedicated Telephony Provider Module for "Munic Guard"
 * --------------------------------------------------------------------------
 * WHY A SEPARATE FILE?
 * All Twilio SDK calls live right here in provider.js.
 * That way, if Munic Guard later switches from Twilio to Exotel, Plivo,
 * or another carrier, you only need to replace this file—none of your
 * Express routes or database logic will break.
 *
 * AUTHENTICATION PATTERN:
 * Uses Twilio API Key authentication (recommended over Auth Token because
 * API Keys can be rotated or revoked individually without changing your
 * main account secret).
 */

import twilio from 'twilio';

const MUNIC_GUARD_FRIENDLY_NAME = 'Munic Guard';

/**
 * Checks if MOCK_MODE is enabled in environment variables.
 * When MOCK_MODE=true, we skip all real Twilio network requests and generate
 * simulated unique numbers so students can test the full workflow for free.
 */
export function isMockModeEnabled() {
  return String(process.env.MOCK_MODE || '').trim().toLowerCase() === 'true';
}

/**
 * Reads and validates the required Twilio environment variables WITHOUT
 * ever logging or sending secret values to the frontend.
 *
 * Checks:
 * - TWILIO_ACCOUNT_SID exists and starts with "AC"
 * - TWILIO_API_KEY_SID exists and starts with "SK"
 * - TWILIO_API_KEY_SECRET exists and is non-empty
 */
export function validateTwilioEnv() {
  const accountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const apiKeySid = (process.env.TWILIO_API_KEY_SID || '').trim();
  const apiKeySecret = (process.env.TWILIO_API_KEY_SECRET || '').trim();

  const errors = [];

  if (!accountSid) {
    errors.push({
      variable: 'TWILIO_ACCOUNT_SID',
      status: 'missing',
      message: 'TWILIO_ACCOUNT_SID is missing from environment variables.'
    });
  } else if (!accountSid.startsWith('AC')) {
    errors.push({
      variable: 'TWILIO_ACCOUNT_SID',
      status: 'invalid_prefix',
      message: 'TWILIO_ACCOUNT_SID has the wrong format (it must start with "AC").'
    });
  }

  if (!apiKeySid) {
    errors.push({
      variable: 'TWILIO_API_KEY_SID',
      status: 'missing',
      message: 'TWILIO_API_KEY_SID is missing from environment variables.'
    });
  } else if (!apiKeySid.startsWith('SK')) {
    errors.push({
      variable: 'TWILIO_API_KEY_SID',
      status: 'invalid_prefix',
      message: 'TWILIO_API_KEY_SID has the wrong format (it must start with "SK").'
    });
  }

  if (!apiKeySecret) {
    errors.push({
      variable: 'TWILIO_API_KEY_SECRET',
      status: 'missing',
      message: 'TWILIO_API_KEY_SECRET is missing from environment variables.'
    });
  }

  return {
    valid: errors.length === 0,
    mockMode: isMockModeEnabled(),
    // Expose ONLY safe booleans/prefix hints—never actual credentials!
    checks: {
      TWILIO_ACCOUNT_SID: !accountSid ? 'missing' : accountSid.startsWith('AC') ? 'ok' : 'wrong_prefix',
      TWILIO_API_KEY_SID: !apiKeySid ? 'missing' : apiKeySid.startsWith('SK') ? 'ok' : 'wrong_prefix',
      TWILIO_API_KEY_SECRET: !apiKeySecret ? 'missing' : 'ok',
    },
    errors
  };
}

/**
 * Helper: creates an authenticated Twilio client using API Key + Account SID.
 * Matches the official Twilio API Key pattern:
 *   twilio(apiKeySid, apiKeySecret, { accountSid })
 */
function createTwilioClient() {
  const validation = validateTwilioEnv();
  if (!validation.valid) {
    const summary = validation.errors.map((e) => e.message).join(' ');
    const err = new Error(summary);
    err.statusCode = 400;
    err.isValidationError = true;
    err.validation = validation;
    throw err;
  }

  return twilio(
    process.env.TWILIO_API_KEY_SID.trim(),
    process.env.TWILIO_API_KEY_SECRET.trim(),
    { accountSid: process.env.TWILIO_ACCOUNT_SID.trim() }
  );
}

/**
 * Translates raw Twilio / HTTP / network errors into clear, plain-language
 * messages so users know exactly how to fix issues.
 */
export function translateTwilioError(err) {
  const status = err?.status || err?.statusCode || 500;
  const code = err?.code;
  const rawMessage = String(err?.message || '');
  const lower = rawMessage.toLowerCase();

  // Keep our own env validation errors intact
  if (err?.isValidationError) {
    return {
      statusCode: 400,
      category: 'env_validation',
      message: rawMessage
    };
  }

  // 1. 401 / Invalid Credentials
  if (
    status === 401 ||
    code === 20003 ||
    lower.includes('authenticate') ||
    lower.includes('unauthorized') ||
    lower.includes('invalid credentials') ||
    lower.includes('invalid api key')
  ) {
    return {
      statusCode: 401,
      category: 'auth',
      message:
        'Twilio authentication failed (401). Please recheck your TWILIO_ACCOUNT_SID (AC...), TWILIO_API_KEY_SID (SK...), and TWILIO_API_KEY_SECRET.'
    };
  }

  // 2. Country requires Regulatory Bundle or local address (common for India +91)
  if (
    code === 21649 ||
    code === 21631 ||
    code === 21651 ||
    lower.includes('regulatory') ||
    lower.includes('bundle') ||
    lower.includes('address') ||
    lower.includes('supporting document') ||
    lower.includes('end user')
  ) {
    return {
      statusCode: 400,
      category: 'regulatory',
      message:
        'Regulatory documents required: Numbers in this country (common for India +91) require a verified Twilio Regulatory Bundle or local address. Please select United States (US) for your prototype, or submit regulatory documents in the Twilio Console.'
    };
  }

  // 3. Trial account limits or insufficient balance
  if (
    code === 21408 ||
    code === 21606 ||
    code === 21264 ||
    code === 20008 ||
    lower.includes('trial') ||
    lower.includes('insufficient') ||
    lower.includes('balance') ||
    lower.includes('funds') ||
    lower.includes('upgrade') ||
    lower.includes('limit')
  ) {
    return {
      statusCode: 402,
      category: 'trial_or_balance',
      message:
        'Trial limit or insufficient balance: Twilio trial accounts can only hold limited numbers and have purchase restrictions. You may need to upgrade your Twilio account or add credit.'
    };
  }

  // 4. Network / DNS / Firewall error reaching Twilio
  if (
    err?.code === 'ENOTFOUND' ||
    err?.code === 'ECONNREFUSED' ||
    err?.code === 'ETIMEDOUT' ||
    err?.code === 'EAI_AGAIN' ||
    err?.code === 'ECONNRESET' ||
    lower.includes('network') ||
    lower.includes('fetch failed') ||
    lower.includes('socket hang up')
  ) {
    return {
      statusCode: 503,
      category: 'network',
      message:
        'Network error: The server could not reach Twilio. Check your internet connection or verify whether this hosting environment allows outbound HTTPS connections to api.twilio.com.'
    };
  }

  // 5. No numbers available
  if (
    code === 21452 ||
    lower.includes('no phone numbers') ||
    lower.includes('not available') ||
    lower.includes('not found')
  ) {
    return {
      statusCode: 404,
      category: 'unavailable',
      message:
        'No voice-enabled local numbers are available for that selection. Please try switching to another country (such as US) or choosing a different area code.'
    };
  }

  return {
    statusCode: status >= 400 && status < 600 ? status : 500,
    category: 'twilio_error',
    message: rawMessage || 'Unexpected Twilio API error occurred.'
  };
}

// Track generated mock numbers during a session so MOCK_MODE always produces unique numbers
const usedMockNumbers = new Set();

function generateUniqueMockNumber(country = 'US') {
  const upper = String(country || 'US').toUpperCase();
  for (let i = 0; i < 20; i++) {
    let candidate;
    if (upper === 'IN') {
      const mid = Math.floor(2000 + Math.random() * 7999);
      const tail = Math.floor(1000 + Math.random() * 8999);
      candidate = `+9144${mid}${tail}`;
    } else {
      const area = ['415', '202', '312', '646', '512'][Math.floor(Math.random() * 5)];
      const line = Math.floor(1000 + Math.random() * 8999);
      candidate = `+1${area}555${line}`;
    }
    if (!usedMockNumbers.has(candidate)) {
      usedMockNumbers.add(candidate);
      return candidate;
    }
  }
  return `+1415555${Date.now().toString().slice(-4)}`;
}

function generateMockSid(prefix = 'PN') {
  const hex = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${prefix}${hex}`;
}

/**
 * STARTUP CHECK:
 * Calls client.api.accounts(TWILIO_ACCOUNT_SID).fetch() so we can verify
 * credentials work and display the account status (active, trial, suspended)
 * and account type on page load before buying anything.
 */
export async function checkTwilioAccountStatus() {
  const env = validateTwilioEnv();

  if (isMockModeEnabled()) {
    return {
      ok: true,
      mockMode: true,
      env,
      account: {
        friendlyName: 'Munic Guard Sandbox (MOCK_MODE)',
        status: 'active',
        type: 'Simulated Trial (Mock Mode)',
        dateCreated: new Date().toISOString()
      }
    };
  }

  if (!env.valid) {
    return {
      ok: false,
      mockMode: false,
      env,
      account: null,
      error: env.errors.map((e) => e.message).join(' ')
    };
  }

  try {
    const client = createTwilioClient();
    const account = await client.api.accounts(process.env.TWILIO_ACCOUNT_SID.trim()).fetch();

    return {
      ok: true,
      mockMode: false,
      env,
      account: {
        friendlyName: account.friendlyName,
        status: account.status, // e.g. 'active', 'suspended', 'closed'
        type: account.type,     // e.g. 'Trial' or 'Full'
        dateCreated: account.dateCreated
      }
    };
  } catch (err) {
    const translated = translateTwilioError(err);
    return {
      ok: false,
      mockMode: false,
      env,
      account: null,
      error: translated.message,
      errorCategory: translated.category
    };
  }
}

/**
 * STEP 2a & 2b: List numbers already on the Twilio account.
 * - If one has friendlyName === "Munic Guard", return it and stop!
 * - Otherwise, if any other number exists (e.g., a trial number), return it
 *   so the UI can offer "Use this number for Munic Guard".
 * - Otherwise return empty so the UI proceeds to search available numbers.
 */
export async function inspectExistingAccountNumbers(localActiveNumber = null) {
  if (isMockModeEnabled()) {
    if (localActiveNumber && localActiveNumber.status === 'active') {
      return {
        municGuardNumber: {
          sid: localActiveNumber.providerNumberId,
          phoneNumber: localActiveNumber.phoneNumber,
          friendlyName: MUNIC_GUARD_FRIENDLY_NAME,
          voiceUrl: localActiveNumber.voiceUrl || '',
          capabilities: localActiveNumber.capabilities || { voice: true, sms: true },
          dateCreated: new Date(localActiveNumber.purchasedAt).toISOString()
        },
        otherNumbers: []
      };
    }
    return {
      municGuardNumber: null,
      otherNumbers: []
    };
  }

  try {
    const client = createTwilioClient();
    const incoming = await client.incomingPhoneNumbers.list({ limit: 50 });

    const formatted = incoming.map((n) => ({
      sid: n.sid,
      phoneNumber: n.phoneNumber,
      friendlyName: n.friendlyName || '',
      voiceUrl: n.voiceUrl || '',
      capabilities: {
        voice: Boolean(n.capabilities?.voice),
        sms: Boolean(n.capabilities?.sms)
      },
      dateCreated: n.dateCreated
    }));

    const municGuardNumber = formatted.find(
      (n) => n.friendlyName.trim().toLowerCase() === MUNIC_GUARD_FRIENDLY_NAME.toLowerCase()
    ) || null;

    const otherNumbers = formatted.filter(
      (n) => n.friendlyName.trim().toLowerCase() !== MUNIC_GUARD_FRIENDLY_NAME.toLowerCase()
    );

    return { municGuardNumber, otherNumbers };
  } catch (err) {
    const translated = translateTwilioError(err);
    const wrapped = new Error(translated.message);
    wrapped.statusCode = translated.statusCode;
    throw wrapped;
  }
}

/**
 * STEP 2b Action: "Use this number for Munic Guard"
 * Updates an existing number's friendlyName to "Munic Guard" (and optional voiceUrl)
 * instead of purchasing a second number.
 */
export async function assignExistingNumberToMunicGuard(sid, voiceUrl = '') {
  if (isMockModeEnabled()) {
    return {
      sid,
      phoneNumber: generateUniqueMockNumber('US'),
      friendlyName: MUNIC_GUARD_FRIENDLY_NAME,
      voiceUrl: voiceUrl || '',
      capabilities: { voice: true, sms: true },
      status: 'active'
    };
  }

  try {
    const client = createTwilioClient();
    const updatePayload = {
      friendlyName: MUNIC_GUARD_FRIENDLY_NAME
    };

    if (voiceUrl && voiceUrl.trim()) {
      updatePayload.voiceUrl = voiceUrl.trim();
      updatePayload.voiceMethod = 'POST';
    }

    const updated = await client.incomingPhoneNumbers(sid).update(updatePayload);
    return {
      sid: updated.sid,
      phoneNumber: updated.phoneNumber,
      friendlyName: updated.friendlyName,
      voiceUrl: updated.voiceUrl || '',
      capabilities: {
        voice: Boolean(updated.capabilities?.voice),
        sms: Boolean(updated.capabilities?.sms)
      },
      status: 'active'
    };
  } catch (err) {
    const translated = translateTwilioError(err);
    const wrapped = new Error(translated.message);
    wrapped.statusCode = translated.statusCode;
    throw wrapped;
  }
}

/**
 * STEP 2c: Search for available voice-capable local numbers (limit 5).
 */
export async function searchAvailableLocalNumbers(country = 'US') {
  const upper = String(country || 'US').toUpperCase();

  if (isMockModeEnabled()) {
    // Generate 5 unique simulated local numbers for the selected country
    const cities =
      upper === 'IN'
        ? [
            { locality: 'Chennai', region: 'TN' },
            { locality: 'Bengaluru', region: 'KA' },
            { locality: 'Hyderabad', region: 'TS' },
            { locality: 'Mumbai', region: 'MH' },
            { locality: 'New Delhi', region: 'DL' }
          ]
        : [
            { locality: 'San Francisco', region: 'CA' },
            { locality: 'Austin', region: 'TX' },
            { locality: 'Chicago', region: 'IL' },
            { locality: 'Washington', region: 'DC' },
            { locality: 'New York', region: 'NY' }
          ];

    return cities.map((place) => {
      const phoneNumber = generateUniqueMockNumber(upper);
      return {
        phoneNumber,
        friendlyName: phoneNumber,
        locality: place.locality,
        region: place.region,
        country: upper,
        capabilities: { voice: true, sms: true }
      };
    });
  }

  try {
    const client = createTwilioClient();
    const results = await client.availablePhoneNumbers(upper).local.list({
      voiceEnabled: true,
      limit: 5
    });

    if (!results || results.length === 0) {
      const noNumErr = new Error(
        `No voice-enabled local numbers are available in ${upper}. Try another country (such as US) or a different area code.`
      );
      noNumErr.statusCode = 404;
      throw noNumErr;
    }

    return results.map((n) => ({
      phoneNumber: n.phoneNumber,
      friendlyName: n.friendlyName || n.phoneNumber,
      locality: n.locality || '',
      region: n.region || '',
      country: upper,
      capabilities: {
        voice: Boolean(n.capabilities?.voice),
        sms: Boolean(n.capabilities?.sms)
      }
    }));
  } catch (err) {
    if (err.statusCode === 404) throw err;
    const translated = translateTwilioError(err);
    const wrapped = new Error(translated.message);
    wrapped.statusCode = translated.statusCode;
    throw wrapped;
  }
}

/**
 * STEP 2d: Purchase a dedicated number with friendlyName = "Munic Guard".
 * Optionally sets voiceUrl (HTTP POST) if provided.
 */
export async function purchaseMunicGuardNumber(phoneNumber, voiceUrl = '') {
  if (isMockModeEnabled()) {
    return {
      sid: generateMockSid('PN_MOCK_'),
      phoneNumber,
      friendlyName: MUNIC_GUARD_FRIENDLY_NAME,
      voiceUrl: voiceUrl ? voiceUrl.trim() : '',
      capabilities: { voice: true, sms: true },
      status: 'active',
      purchasedAt: Date.now()
    };
  }

  try {
    const client = createTwilioClient();
    const createPayload = {
      phoneNumber,
      friendlyName: MUNIC_GUARD_FRIENDLY_NAME
    };

    // Only set voiceUrl if the user explicitly filled in the optional field
    if (voiceUrl && voiceUrl.trim()) {
      createPayload.voiceUrl = voiceUrl.trim();
      createPayload.voiceMethod = 'POST';
    }

    const purchased = await client.incomingPhoneNumbers.create(createPayload);

    return {
      sid: purchased.sid,
      phoneNumber: purchased.phoneNumber,
      friendlyName: purchased.friendlyName || MUNIC_GUARD_FRIENDLY_NAME,
      voiceUrl: purchased.voiceUrl || '',
      capabilities: {
        voice: Boolean(purchased.capabilities?.voice),
        sms: Boolean(purchased.capabilities?.sms)
      },
      status: 'active',
      purchasedAt: Date.now()
    };
  } catch (err) {
    const translated = translateTwilioError(err);
    const wrapped = new Error(translated.message);
    wrapped.statusCode = translated.statusCode;
    throw wrapped;
  }
}

/**
 * STEP 5: Update optional Voice Webhook URL (HTTP POST) on the Munic Guard number.
 */
export async function updateMunicGuardWebhook(sid, voiceUrl = '') {
  if (isMockModeEnabled()) {
    return {
      sid,
      voiceUrl: voiceUrl ? voiceUrl.trim() : ''
    };
  }

  try {
    const client = createTwilioClient();
    const numberRecord = await client.incomingPhoneNumbers(sid).fetch();
    if ((numberRecord.friendlyName || '').trim() !== MUNIC_GUARD_FRIENDLY_NAME) {
      const safetyErr = new Error('Safety guard: Refusing to update a number that is not named "Munic Guard".');
      safetyErr.statusCode = 403;
      throw safetyErr;
    }

    const updated = await client.incomingPhoneNumbers(sid).update({
      voiceUrl: voiceUrl ? voiceUrl.trim() : '',
      voiceMethod: 'POST'
    });

    return {
      sid: updated.sid,
      voiceUrl: updated.voiceUrl || ''
    };
  } catch (err) {
    if (err.statusCode === 403) throw err;
    const translated = translateTwilioError(err);
    const wrapped = new Error(translated.message);
    wrapped.statusCode = translated.statusCode;
    throw wrapped;
  }
}

/**
 * STEP 4: Release ONLY the number whose friendlyName is "Munic Guard".
 * Double-checks friendlyName via Twilio API before calling .remove() so it
 * can NEVER delete any other personal/trial number on the account.
 */
export async function releaseMunicGuardNumber(sid) {
  if (isMockModeEnabled()) {
    return { success: true };
  }

  try {
    const client = createTwilioClient();
    const existing = await client.incomingPhoneNumbers(sid).fetch();

    if ((existing.friendlyName || '').trim().toLowerCase() !== MUNIC_GUARD_FRIENDLY_NAME.toLowerCase()) {
      const guardErr = new Error(
        `Safety block: Number ${existing.phoneNumber} is named "${existing.friendlyName}", not "Munic Guard". Release aborted to protect your other account numbers.`
      );
      guardErr.statusCode = 403;
      throw guardErr;
    }

    await client.incomingPhoneNumbers(sid).remove();
    return { success: true };
  } catch (err) {
    if (err.statusCode === 403) throw err;
    const translated = translateTwilioError(err);
    const wrapped = new Error(translated.message);
    wrapped.statusCode = translated.statusCode;
    throw wrapped;
  }
}

/**
 * TwiML generators for incoming IVR calls when a webhook URL is connected.
 */
export function generateIncomingTwiML(webhookBaseUrl) {
  const VoiceResponse = twilio.twiml.VoiceResponse;
  const response = new VoiceResponse();

  response.say(
    { voice: 'Polly.Aditi', language: 'en-IN' },
    'Welcome to Munic Guard. Your civic safety and emergency assistance platform.'
  );

  const gather = response.gather({
    numDigits: 1,
    action: `${webhookBaseUrl}/api/telephony/voice/gather`,
    method: 'POST',
    timeout: 10
  });

  gather.say(
    { voice: 'Polly.Aditi', language: 'en-IN' },
    'Press 1 to report a Municipal Problem. Press 2 to report a Public Safety Issue. Press 3 for Emergency Assistance. Press 4 to speak to Support.'
  );

  response.say(
    { voice: 'Polly.Aditi', language: 'en-IN' },
    'We did not receive any input. Thank you for calling Munic Guard. Goodbye.'
  );
  response.hangup();

  return response.toString();
}

export function generateMenuSelectionTwiML(digits, webhookBaseUrl, fromNumber = '') {
  const VoiceResponse = twilio.twiml.VoiceResponse;
  const response = new VoiceResponse();
  const recordAction = `${webhookBaseUrl}/api/telephony/voice/record-complete?digit=${digits}&from=${encodeURIComponent(fromNumber || '')}`;

  const prompts = {
    '1': 'You have selected Municipal Complaint Registration. Please state your complaint and location after the beep. Press hash when finished.',
    '2': 'You have selected Public Safety Report. Please describe the safety issue and landmark after the beep. Press hash when finished.',
    '3': 'Emergency Assistance selected. If your life is in immediate danger, dial emergency services directly. Please state your emergency and location after the beep.',
    '4': 'You have reached Munic Guard Support. Please leave your message after the beep.'
  };

  if (prompts[digits]) {
    response.say({ voice: 'Polly.Aditi', language: 'en-IN' }, prompts[digits]);
    response.record({
      action: recordAction,
      maxLength: digits === '3' ? 180 : 120,
      finishOnKey: '#',
      playBeep: true
    });
    response.say(
      { voice: 'Polly.Aditi', language: 'en-IN' },
      'Thank you. Your report has been recorded in Munic Guard.'
    );
  } else {
    response.say(
      { voice: 'Polly.Aditi', language: 'en-IN' },
      'Invalid selection. Please call back and select 1, 2, 3, or 4.'
    );
    response.hangup();
  }

  return response.toString();
}

export function generateRecordingCompleteTwiML() {
  const VoiceResponse = twilio.twiml.VoiceResponse;
  const response = new VoiceResponse();
  response.say(
    { voice: 'Polly.Aditi', language: 'en-IN' },
    'Your voice report has been recorded and registered in Munic Guard. Thank you.'
  );
  response.hangup();
  return response.toString();
}
