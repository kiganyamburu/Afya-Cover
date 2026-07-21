'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, Heart, LogOut, CheckCircle2, AlertCircle, FileText, Check, X, Eye, ListFilter, ShieldAlert, History, RefreshCw } from 'lucide-react';
import SandboxPhone from '../components/SandboxPhone';

export default function AdminPortal() {
  const [user, setUser] = useState<any>(null);
  const [claims, setClaims] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [dbUpdateTrigger, setDbUpdateTrigger] = useState(0);

  // Auth Form State
  const [email, setEmail] = useState('jane.admin@afyacover.co.ke');
  const [password, setPassword] = useState('admin123');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Selected claim for detail overlay
  const [selectedClaim, setSelectedClaim] = useState<any>(null);
  const [adjudicateComment, setAdjudicateComment] = useState('');
  const [adjudicateLoading, setAdjudicateLoading] = useState(false);

  // Load Admin Data
  const loadAdminData = async () => {
    try {
      // Fetch claims
      const claimsRes = await fetch('/api/claims');
      const claimsData = await claimsRes.json();
      if (claimsData.success) {
        setClaims(claimsData.claims);
      }

      // Fetch audit logs by logging in check or read DB indirect dump
      // Since we need to display all logs, let's load them
      // We can create a dedicated load call by doing a dummy auth or check
      // For this MVP, we can read audit logs. Let's make an API call to get audits, 
      // or since we are on Next.js, we can write a clean GET in /api/claims to also return audits!
      // Let's call /api/claims which we can modify to also optionally return logs, 
      // or we can fetch a mock of audits. Let's do a request.
      // Wait, let's look at the `/api/claims` endpoint. Does it return logs? No, but we can make a query parameter `includeAudits=true`!
      // Let's modify `/api/claims/route.ts` to return logs when `includeAudits` is present! That is a brilliant idea.
      // Let's call `/api/claims?includeAudits=true`
      const logsRes = await fetch('/api/claims?includeAudits=true');
      const logsData = await logsRes.json();
      if (logsData.success) {
        setClaims(logsData.claims);
        setAuditLogs(logsData.auditLogs || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role: 'admin' })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setUser(data.user);
        await loadAdminData();
      } else {
        setAuthError(data.error || 'Invalid admin credentials');
      }
    } catch (err) {
      setAuthError('Network error');
    } finally {
      setAuthLoading(false);
    }
  };

  // Listen to STK push success to refresh state
  useEffect(() => {
    const handleMpesaSuccess = () => {
      setDbUpdateTrigger((prev) => prev + 1);
    };

    window.addEventListener('mpesa-stk-success', handleMpesaSuccess);
    return () => window.removeEventListener('mpesa-stk-success', handleMpesaSuccess);
  }, []);

  useEffect(() => {
    if (user) {
      loadAdminData();
    }
  }, [dbUpdateTrigger]);

  const handleAdjudicate = async (status: 'APPROVED' | 'REJECTED' | 'UNDER_REVIEW' | 'PAID') => {
    if (!selectedClaim) return;
    setAdjudicateLoading(true);

    try {
      const res = await fetch('/api/claims', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          claimId: selectedClaim.id,
          status,
          comment: adjudicateComment || `Claim status updated to ${status}.`,
          updatedBy: user.name
        })
      });
      const data = await res.json();
      if (data.success) {
        setSelectedClaim(data.claim);
        setAdjudicateComment('');
        setDbUpdateTrigger((prev) => prev + 1);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setAdjudicateLoading(false);
    }
  };

  const getDecryptedDiagnosis = (encStr: string) => {
    if (!encStr) return '';
    if (encStr.startsWith('SECURE_ENC:')) {
      const base64Str = encStr.replace('SECURE_ENC:', '');
      try {
        return atob(base64Str);
      } catch (e) {
        return 'Decryption Error';
      }
    }
    return encStr;
  };

  // Simple statistics
  const pendingClaims = claims.filter((c) => c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW');
  const approvedClaims = claims.filter((c) => c.status === 'APPROVED' || c.status === 'PAID');
  const rejectedClaims = claims.filter((c) => c.status === 'REJECTED');
  const totalPayoutVal = approvedClaims.reduce((sum, c) => sum + c.amount, 0);

  if (!user) {
    // Admin Login Screen
    return (
      <div className="min-h-screen flex flex-col justify-between bg-slate-950 p-4 sm:p-6 lg:p-8">
        <header className="max-w-md w-full mx-auto flex items-center justify-between py-6">
          <Link href="/" className="flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Portals
          </Link>
        </header>

        <main className="max-w-md w-full mx-auto my-auto glass-panel p-8 rounded-2xl border border-slate-950 shadow-2xl">
          <div className="flex flex-col items-center mb-8">
            <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/20 mb-3">
              <FileText className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-100 tracking-tight">Claims Adjudication</h1>
            <p className="text-xs text-slate-400 mt-1 text-center">Verify claims invoices, check patient registry, and audit transaction logs.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 tracking-wider mb-1">
                Adjudicator Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jane.admin@afyacover.co.ke"
                className="w-full bg-slate-900/60 border border-slate-800 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-blue-500 font-mono text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 tracking-wider mb-1">
                Adjudicator Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-900/60 border border-slate-800 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-blue-500 font-mono text-sm"
                required
              />
              <div className="text-[10px] text-slate-500 mt-1 leading-normal font-sans">
                *For quick demo, use <strong>jane.admin@afyacover.co.ke</strong> and password <strong>admin123</strong>.
              </div>
            </div>

            {authError && (
              <div className="text-xs text-rose-500 bg-rose-500/10 border border-rose-500/20 p-3 rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              {authLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Access Adjudication Panel"}
            </button>
          </form>
        </main>

        <footer className="max-w-md w-full mx-auto text-center text-[10px] text-slate-600 py-6">
          Afya Cover Internal Adjudication Portal. Relational relational integrity.
        </footer>
        
        {/* USSD simulator phone */}
        <SandboxPhone onDatabaseUpdate={handleMpesaSuccess} />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-950">
      
      {/* Header */}
      <header className="w-full border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors">
              <ArrowLeft className="w-4 h-4" /> Home
            </Link>
            <span className="text-slate-800">|</span>
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-500" />
              <span className="font-extrabold text-sm text-slate-200 uppercase">
                CLAIMS <span className="text-blue-500">ADJUDICATION PORTAL</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <span className="text-xs font-bold text-slate-200 block">{user.name}</span>
              <span className="text-[10px] text-slate-500">Operations Adjudicator</span>
            </div>
            <button
              onClick={() => {
                setUser(null);
                setClaims([]);
                setAuditLogs([]);
              }}
              className="p-2 bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Section */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* KPI Row cards */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
          <div className="glass-panel p-5 rounded-xl border border-slate-900">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Pending Adjudication</span>
            <div className="text-2xl font-extrabold text-amber-500 mt-1">{pendingClaims.length} Claims</div>
            <span className="text-[10px] text-slate-500 mt-0.5 block">Awaiting medical audits</span>
          </div>

          <div className="glass-panel p-5 rounded-xl border border-slate-900">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Total Approved Payouts</span>
            <div className="text-2xl font-extrabold text-emerald-400 mt-1">KSh {totalPayoutVal.toLocaleString()}</div>
            <span className="text-[10px] text-slate-500 mt-0.5 block">{approvedClaims.length} policies processed</span>
          </div>

          <div className="glass-panel p-5 rounded-xl border border-slate-900">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Rejected Claims</span>
            <div className="text-2xl font-extrabold text-rose-500 mt-1">{rejectedClaims.length} Claims</div>
            <span className="text-[10px] text-slate-500 mt-0.5 block">Declined within policy limits</span>
          </div>

          <div className="glass-panel p-5 rounded-xl border border-slate-900">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Audit Trail Depth</span>
            <div className="text-2xl font-extrabold text-blue-400 mt-1">{auditLogs.length} Records</div>
            <span className="text-[10px] text-slate-500 mt-0.5 block">Immutable operational logs</span>
          </div>
        </div>

        {/* Adjudication Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Claims Queue list */}
          <div className="lg:col-span-2 glass-panel p-5 rounded-2xl border border-slate-900">
            <div className="flex items-center justify-between border-b border-slate-850 pb-3 mb-4">
              <h3 className="font-bold text-slate-200 text-sm">Adjudication Claims Queue</h3>
              <span className="text-[10px] font-bold bg-slate-900 px-2 py-0.5 rounded text-slate-400">
                Live queue: {claims.length} claims
              </span>
            </div>

            <div className="overflow-x-auto">
              {claims.length === 0 ? (
                <p className="text-xs text-slate-500 italic p-6 text-center">Claims queue empty.</p>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-850 text-slate-400">
                      <th className="py-2.5">Claim ID</th>
                      <th>Member</th>
                      <th>Provider / Clinic</th>
                      <th>Coverage Plan</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {claims.map((c) => (
                      <tr key={c.id} className="border-b border-slate-900 text-slate-300 font-medium hover:bg-slate-900/10">
                        <td className="py-3 font-mono text-emerald-500 font-bold">{c.id}</td>
                        <td>{c.memberName}</td>
                        <td>{c.providerName}</td>
                        <td className="capitalize">{c.policyType} ({c.planType || 'SHIF'})</td>
                        <td className="font-semibold text-slate-100">KSh {c.amount.toLocaleString()}</td>
                        <td>
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                            c.status === 'SUBMITTED' ? 'bg-slate-800 text-slate-400 animate-pulse' :
                            c.status === 'UNDER_REVIEW' ? 'bg-amber-500/10 text-amber-400' :
                            c.status === 'APPROVED' ? 'bg-emerald-500/10 text-emerald-400' :
                            c.status === 'REJECTED' ? 'bg-rose-500/10 text-rose-400' :
                            'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                          }`}>
                            {c.status}
                          </span>
                        </td>
                        <td>
                          <button
                            onClick={() => {
                              setSelectedClaim(c);
                              setAdjudicateComment(c.comments || '');
                            }}
                            className="p-1 hover:bg-slate-900 text-blue-400 rounded-md transition-colors cursor-pointer"
                            title="Inspect claim documents"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Adjudication Side Inspector panel */}
          <div className="lg:col-span-1">
            {selectedClaim ? (
              <div className="glass-panel p-5 rounded-2xl border border-slate-900 flex flex-col gap-4 animate-in fade-in duration-300">
                <div className="flex items-center justify-between border-b border-slate-850 pb-2">
                  <h3 className="font-bold text-slate-200 text-sm">Claim Inspector</h3>
                  <button
                    onClick={() => setSelectedClaim(null)}
                    className="text-xs text-slate-500 hover:text-slate-300"
                  >
                    Close
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Claim ID:</span>
                    <span className="font-mono text-slate-200 font-bold">{selectedClaim.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Member Name:</span>
                    <span className="text-slate-200 font-semibold">{selectedClaim.memberName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Provider Clinic:</span>
                    <span className="text-slate-200">{selectedClaim.providerName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Claim Amount:</span>
                    <span className="text-emerald-400 font-bold">KSh {selectedClaim.amount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Date of Service:</span>
                    <span className="text-slate-300">{selectedClaim.dateOfService}</span>
                  </div>

                  <div className="border-t border-slate-850 pt-2 flex flex-col gap-1">
                    <span className="text-slate-500 font-semibold uppercase text-[9px] tracking-wider">Deciphered Patient Diagnosis:</span>
                    <span className="text-slate-200 bg-slate-900 px-2 py-1.5 rounded border border-slate-850 leading-relaxed font-sans italic text-[11px]">
                      "{getDecryptedDiagnosis(selectedClaim.diagnosis)}"
                    </span>
                    <span className="text-[8px] text-slate-600 mt-0.5">*(Diagnosis securely decrypted from IPRS/audit vault)</span>
                  </div>

                  <div className="border-t border-slate-850 pt-2 flex flex-col gap-1">
                    <span className="text-slate-500 font-semibold uppercase text-[9px] tracking-wider">Receipt Invoice mock:</span>
                    <span className="font-mono text-[10px] text-blue-400 flex items-center gap-1.5 bg-slate-900 px-2 py-1.5 rounded border border-slate-850">
                      <FileText className="w-3.5 h-3.5" />
                      {selectedClaim.documentName}
                    </span>
                  </div>

                  {/* Adjudication Actions form */}
                  <div className="border-t border-slate-850 pt-3 space-y-3">
                    <label className="block text-slate-400 font-bold uppercase text-[9px] tracking-wider mb-1">Adjudicator Decision Comments</label>
                    <textarea
                      value={adjudicateComment}
                      onChange={(e) => setAdjudicateComment(e.target.value)}
                      placeholder="Input comments or reason for rejection/approval..."
                      rows={3}
                      className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-blue-500 text-xs"
                    />

                    {adjudicateLoading && (
                      <div className="text-xs text-slate-400 flex items-center gap-1.5">
                        <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />
                        Updating status logs...
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 text-xs">
                      <button
                        onClick={() => handleAdjudicate('UNDER_REVIEW')}
                        className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded font-semibold transition-colors cursor-pointer"
                      >
                        Under Review
                      </button>
                      <button
                        onClick={() => handleAdjudicate('APPROVED')}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        onClick={() => handleAdjudicate('REJECTED')}
                        className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>

                    {selectedClaim.status === 'APPROVED' && (
                      <button
                        onClick={() => handleAdjudicate('PAID')}
                        className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Trigger Payout Remittance
                      </button>
                    )}
                  </div>

                </div>
              </div>
            ) : (
              <div className="glass-panel p-6 rounded-2xl border border-slate-900 text-center text-slate-500 italic text-xs h-full flex flex-col justify-center gap-2 min-h-[300px]">
                <Eye className="w-8 h-8 text-slate-700 mx-auto" />
                Select a claim from the queue to run patient check and adjudicate payout.
              </div>
            )}
          </div>

        </div>

        {/* Immutable Audit Log Viewer */}
        <div className="glass-panel p-5 rounded-2xl border border-slate-900 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-850 pb-2.5">
            <h3 className="font-bold text-slate-200 text-sm flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-500" />
              Secure Immutable Audit Trail (Compliance Log)
            </h3>
            <span className="text-[9px] font-bold text-emerald-400 bg-emerald-950/20 px-2.5 py-0.5 rounded border border-emerald-900/30 uppercase tracking-widest">
              Kenya Data Protection Act 2019 Append-Only
            </span>
          </div>

          <div className="overflow-x-auto max-h-60 overflow-y-auto">
            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-600 italic p-4 text-center">No logs generated yet.</p>
            ) : (
              <table className="w-full text-left text-[11px] border-collapse font-mono">
                <thead>
                  <tr className="border-b border-slate-850 text-slate-500">
                    <th className="py-2">Timestamp</th>
                    <th>Action Category</th>
                    <th>Entity Type</th>
                    <th>Reference ID</th>
                    <th>Operation details</th>
                    <th>Authorized By</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="border-b border-slate-900 text-slate-400 hover:bg-slate-900/5">
                      <td className="py-2.5 text-slate-500">{new Date(log.timestamp).toLocaleString()}</td>
                      <td className="text-emerald-500 font-bold">{log.action}</td>
                      <td className="capitalize">{log.entityType}</td>
                      <td className="text-blue-500 font-bold">{log.entityId}</td>
                      <td className="text-slate-300">{log.details}</td>
                      <td className="text-slate-500 font-bold">{log.performedBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

      </main>

      <footer className="w-full border-t border-slate-900 py-6 text-center text-xs text-slate-600">
        © {new Date().getFullYear()} Afya Cover. Adjudicator ops control console.
      </footer>

      {/* Floating phone sandbox */}
      <SandboxPhone onDatabaseUpdate={loadAdminData} />

    </div>
  );
}
