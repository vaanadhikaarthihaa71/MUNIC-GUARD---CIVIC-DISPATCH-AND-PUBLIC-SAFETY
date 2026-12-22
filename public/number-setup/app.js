// public/number-setup/app.js
// Plain browser JavaScript client for "Munic Guard Number Setup"

let activeNumberRecord = null;
let pendingConfirmAction = null;

const el = (id) => document.getElementById(id);

function showBanner(type, message) {
  const banner = el('feedback-banner');
  const text = el('feedback-text');
  banner.className = `banner ${type}`;
  text.textContent = message;
}

function hideBanner() {
  el('feedback-banner').className = 'banner hidden';
}

function openConfirmModal(title, message, okLabel, isDanger, onConfirm) {
  el('confirm-title').textContent = title;
  el('confirm-message').textContent = message;
  const okBtn = el('confirm-ok');
  okBtn.textContent = okLabel;
  okBtn.className = isDanger ? 'btn-danger' : 'btn-primary';
  pendingConfirmAction = onConfirm;
  el('confirm-modal').classList.remove('hidden');
}

function closeConfirmModal() {
  pendingConfirmAction = null;
  el('confirm-modal').classList.add('hidden');
}

el('feedback-close').addEventListener('click', hideBanner);
el('confirm-cancel').addEventListener('click', closeConfirmModal);
el('confirm-ok').addEventListener('click', async () => {
  const fn = pendingConfirmAction;
  closeConfirmModal();
  if (typeof fn === 'function') await fn();
});

// 1. Startup Check on Page Load
async function runStartupCheck() {
  el('startup-meta').textContent = 'Checking Twilio credentials & account status...';
  el('btn-recheck').disabled = true;

  try {
    const res = await fetch('/api/telephony/startup-check');
    const data = await res.json();

    renderEnvChecklist(data.env, data.mockMode);
    renderAccountSummary(data);
    renderActiveOrSetup(data.activeNumber);
    renderHistoryTable(data.history || []);

    if (!data.ok && !data.mockMode && data.error) {
      showBanner('error', data.error);
    }
  } catch (err) {
    showBanner('error', 'Could not reach the Munic Guard backend server. Ensure Express is running.');
  } finally {
    el('btn-recheck').disabled = false;
  }
}

function renderEnvChecklist(env, mockMode) {
  const grid = el('env-checklist');
  grid.innerHTML = '';

  const checks = env?.checks || {};
  const entries = [
    { key: 'TWILIO_ACCOUNT_SID', state: checks.TWILIO_ACCOUNT_SID || 'missing', hint: 'Starts with AC' },
    { key: 'TWILIO_API_KEY_SID', state: checks.TWILIO_API_KEY_SID || 'missing', hint: 'Starts with SK' },
    { key: 'TWILIO_API_KEY_SECRET', state: checks.TWILIO_API_KEY_SECRET || 'missing', hint: 'Non-empty secret' },
    { key: 'MOCK_MODE', state: mockMode ? 'enabled' : 'disabled', hint: mockMode ? 'Simulated (Free)' : 'Live Twilio API' }
  ];

  entries.forEach((item) => {
    const box = document.createElement('div');
    box.className = 'env-item';

    let labelClass = 'status-ok';
    let labelText = 'Configured';

    if (item.key === 'MOCK_MODE') {
      labelClass = mockMode ? 'status-warn' : 'status-ok';
      labelText = mockMode ? 'MOCK_MODE=true (Twilio skipped)' : 'Live Mode';
    } else if (item.state === 'missing') {
      labelClass = mockMode ? 'status-warn' : 'status-err';
      labelText = mockMode ? 'Missing (ignored in MOCK_MODE)' : `Missing (${item.hint})`;
    } else if (item.state === 'wrong_prefix') {
      labelClass = 'status-err';
      labelText = `Wrong prefix (${item.hint})`;
    }

    box.innerHTML = `<strong>${item.key}</strong><span class="${labelClass}">${labelText}</span>`;
    grid.appendChild(box);
  });
}

function renderAccountSummary(data) {
  const summary = el('account-summary');
  const meta = el('startup-meta');

  if (data.account) {
    summary.classList.remove('hidden');
    meta.textContent = data.mockMode
      ? 'Running in MOCK_MODE — simulated virtual numbers enabled (free testing).'
      : 'Twilio API Key verified via client.api.accounts(ACCOUNT_SID).fetch().';

    summary.innerHTML = `
      <div class="account-kv"><span>Account Name</span><strong>${escapeHtml(data.account.friendlyName || 'Twilio Account')}</strong></div>
      <div class="account-kv"><span>Account Status</span><strong>${escapeHtml(String(data.account.status || 'unknown').toUpperCase())}</strong></div>
      <div class="account-kv"><span>Account Type</span><strong>${escapeHtml(String(data.account.type || 'unknown'))}</strong></div>
    `;
  } else {
    summary.classList.add('hidden');
    meta.textContent = 'Credentials missing or invalid. Fix your .env file or set MOCK_MODE=true to test.';
  }
}

function renderActiveOrSetup(number) {
  activeNumberRecord = number || null;

  if (activeNumberRecord) {
    el('active-number-panel').classList.remove('hidden');
    el('setup-controls-panel').classList.add('hidden');

    el('active-phone').textContent = activeNumberRecord.phoneNumber;
    const modeLabel = activeNumberRecord.isMock ? 'Simulated (Mock)' : 'Live Twilio Number';
    const purchased = new Date(activeNumberRecord.purchasedAt).toLocaleString();
    el('active-meta').textContent = `${modeLabel} · Country: ${activeNumberRecord.country} · SID: ${activeNumberRecord.providerNumberId} · Provisioned: ${purchased}`;

    const voiceCap = activeNumberRecord.capabilities?.voice !== false ? 'Voice: Enabled' : 'Voice: No';
    const smsCap = activeNumberRecord.capabilities?.sms !== false ? 'SMS: Enabled' : 'SMS: No';
    el('active-capabilities').textContent = `Capabilities: ${voiceCap} · ${smsCap}`;
    el('active-webhook-input').value = activeNumberRecord.voiceUrl || '';
  } else {
    el('active-number-panel').classList.add('hidden');
    el('setup-controls-panel').classList.remove('hidden');
  }
}

function renderHistoryTable(history) {
  const tbody = el('history-tbody');
  if (!history || history.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">No numbers provisioned yet.</td></tr>';
    return;
  }

  tbody.innerHTML = history
    .map((row) => {
      const dateStr = new Date(row.purchasedAt).toLocaleDateString();
      const statusText = row.status === 'active' ? 'Active' : 'Released';
      const statusClass = row.status === 'active' ? 'status-ok' : 'status-warn';
      return `
        <tr>
          <td class="mono">${escapeHtml(row.phoneNumber)}</td>
          <td class="mono">${escapeHtml(row.providerNumberId)}</td>
          <td>${escapeHtml(row.country)}</td>
          <td>${escapeHtml(dateStr)}</td>
          <td class="${statusClass}">${statusText}</td>
        </tr>
      `;
    })
    .join('');
}

// 2. Click "Get Munic Guard Number"
el('btn-get-number').addEventListener('click', async () => {
  hideBanner();
  el('existing-other-panel').classList.add('hidden');
  el('available-numbers-panel').classList.add('hidden');

  const btn = el('btn-get-number');
  const country = el('country-select').value;
  btn.disabled = true;
  btn.textContent = 'Checking Twilio Account...';

  try {
    const res = await fetch('/api/telephony/number/inspect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ country })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to check Twilio numbers');

    if (data.outcome === 'found_munic_guard') {
      showBanner('success', data.message);
      await runStartupCheck();
      return;
    }

    if (data.outcome === 'found_other_numbers') {
      showBanner('warn', data.message);
      renderExistingOtherNumbers(data.otherNumbers || [], country);
      return;
    }

    if (data.outcome === 'available_numbers') {
      renderAvailableNumbers(data.numbers || [], data.country || country);
    }
  } catch (err) {
    showBanner('error', err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Get Munic Guard Number';
  }
});

function renderExistingOtherNumbers(numbers, country) {
  const panel = el('existing-other-panel');
  const list = el('existing-other-list');
  list.innerHTML = '';

  numbers.forEach((n) => {
    const card = document.createElement('div');
    card.className = 'number-card';
    card.innerHTML = `
      <div>
        <div class="number-card-title">${escapeHtml(n.phoneNumber)}</div>
        <div class="number-card-sub">
          Current Name: ${escapeHtml(n.friendlyName || 'Unnamed')} · Voice: ${n.capabilities?.voice ? 'Yes' : 'No'} · SMS: ${n.capabilities?.sms ? 'Yes' : 'No'}
        </div>
      </div>
    `;

    const useBtn = document.createElement('button');
    useBtn.type = 'button';
    useBtn.className = 'btn-primary';
    useBtn.textContent = 'Use this number for Munic Guard';
    useBtn.addEventListener('click', () => adoptExistingNumber(n.sid, n.phoneNumber, country));
    card.appendChild(useBtn);
    list.appendChild(card);
  });

  panel.classList.remove('hidden');
}

async function adoptExistingNumber(sid, phoneNumber, country) {
  const voiceUrl = el('setup-webhook-input').value.trim();
  try {
    const res = await fetch('/api/telephony/number/adopt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sid, country, voiceUrl })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not assign existing number');

    showBanner('success', `Existing number ${phoneNumber} is now assigned to Munic Guard.`);
    el('existing-other-panel').classList.add('hidden');
    await runStartupCheck();
  } catch (err) {
    showBanner('error', err.message);
  }
}

function renderAvailableNumbers(numbers, country) {
  const panel = el('available-numbers-panel');
  const list = el('available-list');
  el('available-heading').textContent = `Available Voice-Capable Local Numbers (${country})`;
  list.innerHTML = '';

  numbers.forEach((n) => {
    const card = document.createElement('div');
    card.className = 'number-card';
    card.innerHTML = `
      <div>
        <div class="number-card-title">${escapeHtml(n.phoneNumber)}</div>
        <div class="number-card-sub">
          ${escapeHtml([n.locality, n.region, n.country].filter(Boolean).join(', '))} · Voice: ${n.capabilities?.voice ? 'Yes' : 'No'} · SMS: ${n.capabilities?.sms ? 'Yes' : 'No'}
        </div>
      </div>
    `;

    const buyBtn = document.createElement('button');
    buyBtn.type = 'button';
    buyBtn.className = 'btn-primary';
    buyBtn.textContent = 'Buy this number';
    buyBtn.addEventListener('click', () => {
      openConfirmModal(
        'Confirm Number Purchase',
        `Purchase ${n.phoneNumber} exclusively for Munic Guard? Standard Twilio monthly charges apply in live mode.`,
        'Confirm Purchase',
        false,
        () => purchaseNumber(n.phoneNumber, country)
      );
    });

    card.appendChild(buyBtn);
    list.appendChild(card);
  });

  panel.classList.remove('hidden');
}

async function purchaseNumber(phoneNumber, country) {
  hideBanner();
  const voiceUrl = el('setup-webhook-input').value.trim();

  try {
    const res = await fetch('/api/telephony/number/purchase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber, country, voiceUrl })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to buy number');

    showBanner('success', `Number ${phoneNumber} provisioned and saved for Munic Guard!`);
    el('available-numbers-panel').classList.add('hidden');
    await runStartupCheck();
  } catch (err) {
    showBanner('error', err.message);
  }
}

// 3. Copy Active Number
el('btn-copy-number').addEventListener('click', async () => {
  if (!activeNumberRecord) return;
  try {
    await navigator.clipboard.writeText(activeNumberRecord.phoneNumber);
    const btn = el('btn-copy-number');
    btn.textContent = 'Copied!';
    setTimeout(() => {
      btn.textContent = 'Copy Number';
    }, 2000);
  } catch {
    showBanner('error', 'Clipboard permission blocked by browser.');
  }
});

// 4. Save Optional Voice Webhook URL (HTTP POST)
el('btn-save-webhook').addEventListener('click', async () => {
  if (!activeNumberRecord) return;
  hideBanner();
  const voiceUrl = el('active-webhook-input').value.trim();

  try {
    const res = await fetch('/api/telephony/number/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        providerNumberId: activeNumberRecord.providerNumberId,
        voiceUrl
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to update webhook URL');

    showBanner('success', data.message);
    await runStartupCheck();
  } catch (err) {
    showBanner('error', err.message);
  }
});

// 5. Release ONLY the "Munic Guard" Number
el('btn-release-number').addEventListener('click', () => {
  if (!activeNumberRecord) return;
  openConfirmModal(
    'Release Munic Guard Number',
    `Are you sure you want to release ${activeNumberRecord.phoneNumber}? Only the number named "Munic Guard" will be released; no other numbers on your Twilio account will be touched.`,
    'Release Number',
    true,
    async () => {
      try {
        const res = await fetch('/api/telephony/number/release', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ providerNumberId: activeNumberRecord.providerNumberId })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to release number');

        showBanner('success', data.message);
        await runStartupCheck();
      } catch (err) {
        showBanner('error', err.message);
      }
    }
  );
});

el('btn-recheck').addEventListener('click', runStartupCheck);

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Run startup check automatically on page load
runStartupCheck();
