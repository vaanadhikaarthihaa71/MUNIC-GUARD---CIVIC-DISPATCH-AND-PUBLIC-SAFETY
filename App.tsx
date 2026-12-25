import React, { useState, useEffect, useCallback } from 'react';
import Layout from './components/Layout';
import ReportForm from './components/ReportForm';
import ReportList from './components/ReportList';
import SafetyPortal from './components/SafetyPortal';
import EmergencyPortal from './components/EmergencyPortal';
import { AdminPortal } from './components/AdminPortal';
import { LoginPage, UserSession } from './components/LoginPage';
import { Report, AppTab } from './types';
import { SAMPLE_CIVIC_REPORTS } from './sampleReports';
import { RuralIVRModal } from './components/RuralIVRModal';

const isAdminHash = (hash: string): boolean => {
  const normalized = hash.toLowerCase();
  return normalized.startsWith('#admin') || normalized.startsWith('#telephony');
};

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('report');
  const [reports, setReports] = useState<Report[]>([]);
  const [isBooting, setIsBooting] = useState(true);
  // Session & token are held strictly in memory (never persisted in localStorage)
  const [userSession, setUserSession] = useState<UserSession | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [showIVRModal, setShowIVRModal] = useState(false);
  const [complaintsVersion, setComplaintsVersion] = useState(0);

  useEffect(() => {
    // Purge any stale legacy session from localStorage
    try {
      localStorage.removeItem('municipal_guard_user_session');
    } catch {
      // Ignore storage errors
    }

    const saved = localStorage.getItem('municipal_guard_reports_v5');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hasLegacyCollege = parsed.some((r: any) =>
            (r.location?.manualAddress && r.location.manualAddress.toLowerCase().includes('dhanalakshmi')) ||
            (r.description && r.description.toLowerCase().includes('dhanalakshmi')) ||
            (r.reporterName && r.reporterName.toLowerCase().includes('hackathon'))
          );
          if (hasLegacyCollege) {
            setReports(SAMPLE_CIVIC_REPORTS);
            localStorage.setItem('municipal_guard_reports_v5', JSON.stringify(SAMPLE_CIVIC_REPORTS));
          } else {
            const hasIvr = parsed.some((r: any) => r.bookingSource === 'IVR_BUTTON_PHONE' || r.id === 'MG-PVT-5821' || r.id === 'CIVIC-IVR-5821');
            if (!hasIvr) {
              const ivrSample = SAMPLE_CIVIC_REPORTS.find(r => r.id === 'MG-PVT-5821');
              if (ivrSample) parsed.push(ivrSample);
            }
            setReports(parsed);
          }
        } else {
          setReports(SAMPLE_CIVIC_REPORTS);
        }
      } catch (e) {
        console.error("Failed to load reports", e);
        setReports(SAMPLE_CIVIC_REPORTS);
      }
    } else {
      setReports(SAMPLE_CIVIC_REPORTS);
    }

    const timer = setTimeout(() => setIsBooting(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (reports.length > 0) {
      localStorage.setItem('municipal_guard_reports_v5', JSON.stringify(reports));
    }
  }, [reports]);

  // Enforce role-based routing if URL hash is changed manually
  useEffect(() => {
    const enforceRouteAccess = () => {
      const hash = window.location.hash;
      if (!userSession) return;

      if (userSession.role === 'admin') {
        // Admins always stay on their separate Admin Portal
        if (!isAdminHash(hash)) {
          window.history.replaceState(null, '', '#admin');
        }
        return;
      }

      if (isAdminHash(hash)) {
        // Block citizens from accessing Admin Portal via manual URL change
        window.history.replaceState(null, '', '#portal');
        setActiveTab('report');
      } else if (hash.startsWith('#view-') || hash.startsWith('#records')) {
        setActiveTab('history');
      } else if (hash.startsWith('#sentinel')) {
        setActiveTab('sentinel');
      } else if (hash.startsWith('#emergency')) {
        setActiveTab('emergency');
      } else if (hash.startsWith('#portal')) {
        setActiveTab('report');
      }
    };

    enforceRouteAccess();
    window.addEventListener('hashchange', enforceRouteAccess);
    return () => window.removeEventListener('hashchange', enforceRouteAccess);
  }, [userSession]);

  const handleLogin = useCallback((session: UserSession, token: string) => {
    setUserSession(session);
    setAuthToken(token);

    if (session.role === 'admin') {
      setActiveTab('telephony');
      window.history.replaceState(null, '', '#admin');
    } else {
      setActiveTab('report');
      window.history.replaceState(null, '', '#portal');
    }
  }, []);

  const handleLogout = useCallback(() => {
    if (authToken) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`
        }
      }).catch(() => {});
    }
    setUserSession(null);
    setAuthToken(null);
    setActiveTab('report');
    setShowIVRModal(false);
    window.history.replaceState(null, '', '#');
  }, [authToken]);

  const handleTabChange = useCallback((tab: AppTab) => {
    if (tab === 'telephony' && userSession?.role !== 'admin') {
      setActiveTab('report');
      window.history.replaceState(null, '', '#portal');
      return;
    }

    setActiveTab(tab);
    const hashMap: Record<AppTab, string> = {
      report: '#portal',
      telephony: '#admin',
      history: '#records',
      sentinel: '#sentinel',
      emergency: '#emergency'
    };
    window.history.replaceState(null, '', hashMap[tab]);
  }, [userSession]);

  const persistComplaintToServer = useCallback(async (newReport: Report) => {
    if (!authToken) return;
    try {
      const res = await fetch('/api/complaints', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify(newReport)
      });
      if (res.status === 401) {
        handleLogout();
        return;
      }
      if (res.ok) {
        setComplaintsVersion((v) => v + 1);
      }
    } catch (err) {
      console.warn('Unable to sync complaint to server:', err);
    }
  }, [authToken, handleLogout]);

  const handleReportCreated = useCallback((newReport: Report, skipServerPersist = false) => {
    setReports(prev => {
      if (prev.some(r => r.id === newReport.id)) return prev;
      return [newReport, ...prev];
    });
    if (skipServerPersist) {
      setComplaintsVersion((v) => v + 1);
    } else {
      void persistComplaintToServer(newReport);
    }
    if (userSession?.role !== 'admin') {
      handleTabChange('history');
    }
  }, [persistComplaintToServer, userSession, handleTabChange]);

  const handleUpdateReport = (updatedReport: Report) => {
    setReports(prev => prev.map(r => r.id === updatedReport.id ? updatedReport : r));
  };

  const handleResetDemoData = () => {
    setReports(SAMPLE_CIVIC_REPORTS);
    localStorage.setItem('municipal_guard_reports_v5', JSON.stringify(SAMPLE_CIVIC_REPORTS));
  };

  if (isBooting) {
    return (
      <div
        onClick={() => setIsBooting(false)}
        className="h-screen w-full bg-indigo-600 flex flex-col items-center justify-center p-12 text-center cursor-pointer select-none animate-out fade-out duration-500"
      >
        <div className="w-20 h-20 bg-white rounded-[2rem] flex items-center justify-center shadow-2xl mb-8 animate-bounce">
          <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="3"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        </div>
        <h1 className="text-white text-3xl font-black tracking-tighter italic uppercase mb-1">Munic Guard</h1>
        <p className="text-indigo-200 text-[10px] font-mono uppercase tracking-wider mb-4">Civic Grievance &amp; Public Safety Portal</p>
        <div className="w-12 h-1 bg-white/20 rounded-full overflow-hidden">
          <div className="h-full bg-white w-1/2 animate-[marquee_1s_linear_infinite]"></div>
        </div>
      </div>
    );
  }

  // Unified Login Gate: no portal content or admin dashboard is rendered before auth
  if (!userSession || !authToken) {
    return <LoginPage onLogin={handleLogin} />;
  }

  // Separate Admin Portal screen (completely independent from Citizen Portal layout)
  if (userSession.role === 'admin') {
    return (
      <AdminPortal
        adminName={userSession.name}
        authToken={authToken}
        onLogout={handleLogout}
        onSyncReport={handleReportCreated}
      />
    );
  }

  // Existing Citizen Portal (unchanged workflows & navigation, simplified Records)
  return (
    <>
      <Layout
        activeTab={activeTab}
        onTabChange={handleTabChange}
        currentUser={userSession}
        onLogout={handleLogout}
        reportCount={reports.length}
        onOpenIVR={() => setShowIVRModal(true)}
      >
        {activeTab === 'report' && (
          <div className="animate-in fade-in zoom-in-95 duration-500">
            <ReportForm
              onReportCreated={handleReportCreated}
              reports={reports}
              currentUser={userSession}
              authToken={authToken}
              onOpenIVR={() => setShowIVRModal(true)}
              onViewRecords={() => handleTabChange('history')}
              onComplaintFollowed={() => setComplaintsVersion((v) => v + 1)}
            />
          </div>
        )}
        {activeTab === 'sentinel' && (
          <div className="h-full animate-in fade-in zoom-in-95 duration-500">
            <SafetyPortal />
          </div>
        )}
        {activeTab === 'emergency' && (
          <div className="h-full animate-in fade-in zoom-in-95 duration-500">
            <EmergencyPortal />
          </div>
        )}
        {activeTab === 'history' && (
          <div className="animate-in fade-in slide-in-from-bottom-6 duration-500">
            <ReportList
              reports={reports}
              onUpdateReport={handleUpdateReport}
              onResetDemoData={handleResetDemoData}
              authToken={authToken}
              refreshTrigger={complaintsVersion}
              onUnauthorized={handleLogout}
            />
          </div>
        )}
      </Layout>

      <RuralIVRModal
        isOpen={showIVRModal}
        onClose={() => setShowIVRModal(false)}
        onReportCreated={handleReportCreated}
      />
    </>
  );
};

export default App;
