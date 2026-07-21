'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, Heart, LogOut, CheckCircle2, AlertCircle, Search, Stethoscope, FileText, Send, RefreshCw, ShieldCheck, HelpCircle } from 'lucide-react';
import SandboxPhone from '../components/SandboxPhone';

export default function ProviderPortal() {
  const [user, setUser] = useState<any>(null);
  const [dbUpdateTrigger, setDbUpdateTrigger] = useState(0);

  // Auth Form State
  const [email, setEmail] = useState('dr.kiprop@afyacover.co.ke');
  const [password, setPassword] = useState('doc123');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Coverage check state
  const [patientIdSearch, setPatientIdSearch] = useState('12345678'); // prefill Karanja for quick check
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResult, setSearchResult] = useState<any>(null);
  const [searchError, setSearchError] = useState('');

  // Submit invoice state
  const [claimAmount, setClaimAmount] = useState('4200');
  const [claimDiagnosis, setClaimDiagnosis] = useState('Acute Malaria treatment and labs');
  const [claimDocument, setClaimDocument] = useState('invoice_hospital_882.pdf');
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimSuccess, setClaimSuccess] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role: 'provider' })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setUser(data.user);
      } else {
        setAuthError(data.error || 'Invalid provider credentials');
      }
    } catch (err) {
      setAuthError('Network error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyCover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientIdSearch.trim()) return;

    setSearchLoading(true);
    setSearchError('');
    setSearchResult(null);
    setClaimSuccess(false);

    try {
      const res = await fetch('/api/sha/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkOnly: true,
          nationalId: patientIdSearch.trim()
        })
      });
      const data = await res.json();

      if (res.ok) {
        if (data.registered) {
          setSearchResult(data);
        } else {
          setSearchError(data.message || 'National ID not found in SHA registry.');
        }
      } else {
        setSearchError(data.error || 'Error looking up member status.');
      }
    } catch (err) {
      setSearchError('Network error looking up patient.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSendInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchResult) return;

    setClaimLoading(true);
    setClaimSuccess(false);

    try {
      const res = await fetch('/api/claims', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: searchResult.memberId,
          policyType: 'SHIF', // Default to SHIF for direct provider claims
          planType: 'inpatient',
          amount: claimAmount,
          dateOfService: new Date().toISOString().split('T')[0],
          diagnosis: claimDiagnosis,
          providerName: 'Nairobi West Hospital (GP Center)',
          documentName: claimDocument
        })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setClaimSuccess(true);
        setClaimDiagnosis('');
        setDbUpdateTrigger((prev) => prev + 1);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setClaimLoading(false);
    }
  };

  const handleMpesaSuccess = () => {
    setDbUpdateTrigger((prev) => prev + 1);
  };

  useEffect(() => {
    if (searchResult && user) {
      // Re-trigger patient check to get latest status if database changes
      const refreshPatient = async () => {
        const res = await fetch('/api/sha/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            checkOnly: true,
            nationalId: patientIdSearch.trim()
          })
        });
        const data = await res.json();
        if (data.registered) {
          setSearchResult(data);
        }
      };
      refreshPatient();
    }
  }, [dbUpdateTrigger]);

  if (!user) {
    // Provider Login Screen
    return (
      <div className="min-h-screen flex flex-col justify-between bg-slate-950 p-4 sm:p-6 lg:p-8">
        <header className="max-w-md w-full mx-auto flex items-center justify-between py-6">
          <Link href="/" className="flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Portals
          </Link>
        </header>

        <main className="max-w-md w-full mx-auto my-auto glass-panel p-8 rounded-2xl border border-slate-950 shadow-2xl">
          <div className="flex flex-col items-center mb-8">
            <div className="w-12 h-12 rounded-xl bg-teal-600 flex items-center justify-center shadow-lg shadow-teal-600/20 mb-3">
              <Stethoscope className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-100 tracking-tight">Provider Portal</h1>
            <p className="text-xs text-slate-400 mt-1 text-center">Verify patient cover, calculate pre-auth limits, and dispatch hospital claims.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 tracking-wider mb-1">
                Clinical Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="dr.kiprop@afyacover.co.ke"
                className="w-full bg-slate-900/60 border border-slate-800 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-teal-500 font-mono text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 tracking-wider mb-1">
                Credentials Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-900/60 border border-slate-800 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-teal-500 font-mono text-sm"
                required
              />
              <div className="text-[10px] text-slate-500 mt-1 leading-normal font-sans">
                *For quick demo, use <strong>dr.kiprop@afyacover.co.ke</strong> and password <strong>doc123</strong>.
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
              className="w-full bg-teal-600 hover:bg-teal-500 text-white font-bold py-2.5 rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              {authLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Access Provider Desk"}
            </button>
          </form>
        </main>

        <footer className="max-w-md w-full mx-auto text-center text-[10px] text-slate-600 py-6">
          Afya Cover Medical Desk Provider Node. secure local ledger persistence.
        </footer>
        
        {/* USSD sandbox */}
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
              <Stethoscope className="w-5 h-5 text-teal-500" />
              <span className="font-extrabold text-sm text-slate-200 uppercase">
                CLINICAL PORTAL <span className="text-teal-500">PROVIDER DESK</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <span className="text-xs font-bold text-slate-200 block">{user.name}</span>
              <span className="text-[10px] text-slate-500">Nairobi West Medical Lead</span>
            </div>
            <button
              onClick={() => {
                setUser(null);
                setSearchResult(null);
                setSearchError('');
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
        
        {/* Coverage Checker search box */}
        <div className="glass-panel p-6 rounded-2xl border border-slate-900 max-w-2xl mx-auto space-y-4">
          <div className="text-center max-w-md mx-auto mb-4">
            <h2 className="text-lg font-bold text-slate-100">Patient Cover Status Verifier</h2>
            <p className="text-xs text-slate-400 mt-1">Check SHA/SHIF registration status and verify active private supplementary covers before treatment.</p>
          </div>

          <form onSubmit={handleVerifyCover} className="flex gap-2.5">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={patientIdSearch}
                onChange={(e) => setPatientIdSearch(e.target.value)}
                placeholder="Enter Patient National ID Number (e.g. 12345678)..."
                className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-10 pr-4 py-2.5 text-slate-200 text-sm focus:outline-none focus:border-teal-500 font-mono font-bold"
                required
              />
            </div>
            <button
              type="submit"
              disabled={searchLoading}
              className="px-5 py-2.5 bg-teal-600 hover:bg-teal-500 text-white font-bold rounded-lg text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {searchLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Verify Cover"}
            </button>
          </form>

          {searchError && (
            <div className="text-xs text-rose-500 bg-rose-500/10 border border-rose-500/20 p-3 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {searchError}
            </div>
          )}
        </div>

        {/* Display coverage results and quick claims submission */}
        {searchResult && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-5xl mx-auto animate-in fade-in duration-300">
            
            {/* Left 2 columns: Patient Cover summary details */}
            <div className="lg:col-span-2 space-y-6">
              <div className="glass-panel p-5 rounded-xl border border-slate-900">
                <div className="flex items-center justify-between border-b border-slate-850 pb-3 mb-4">
                  <h3 className="font-bold text-slate-200 text-sm">Verification Verdict</h3>
                  <span className="text-[9px] font-bold bg-slate-900 border border-slate-800 text-slate-400 px-2 py-0.5 rounded">
                    ID: {searchResult.nationalId}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                  <div>
                    <h4 className="text-lg font-bold text-slate-100">{searchResult.name}</h4>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">KRA PIN: {searchResult.kraPin || 'A001****Z'}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-slate-500 font-semibold uppercase">SHA Status:</span>
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                      searchResult.shaStatus === 'ACTIVE' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    }`}>
                      {searchResult.shaStatus}
                    </span>
                  </div>
                </div>

                {/* Cover validation panels */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  
                  {/* 1. National SHIF Cover */}
                  <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-900 flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">National SHIF Scheme</span>
                      <h5 className="font-bold text-slate-200 text-xs mt-1.5">Social Health Insurance Fund Cover</h5>
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      {searchResult.shaStatus === 'ACTIVE' ? (
                        <div className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Cover Active
                        </div>
                      ) : (
                        <div className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" /> Unpaid / Expired
                        </div>
                      )}
                      <span className="text-[10px] text-slate-500">Band: KSh {searchResult.contributionBand.toLocaleString()}/mo</span>
                    </div>
                  </div>

                  {/* 2. Supplementary Covers */}
                  <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-900 flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Private Supplementary Cover</span>
                      <h5 className="font-bold text-slate-200 text-xs mt-1.5">Active Marketplace policies</h5>
                    </div>
                    <div className="mt-4">
                      {searchResult.supplementaryCovers && searchResult.supplementaryCovers.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {searchResult.supplementaryCovers.map((c: any, idx: number) => (
                            <span key={idx} className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-bold px-2 py-0.5 rounded capitalize">
                              {c.planType} ({c.planTier})
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-500 italic block">No active private top-ups.</span>
                      )}
                    </div>
                  </div>

                </div>
              </div>
            </div>

            {/* Right column: Submit Invoice claim for this patient */}
            <div className="lg:col-span-1">
              <div className="glass-panel p-5 rounded-xl border border-slate-900 flex flex-col gap-4">
                <h3 className="font-bold text-slate-200 text-sm border-b border-slate-850 pb-2 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-teal-400" />
                  Dispatch Hospital Invoice
                </h3>

                <form onSubmit={handleSendInvoice} className="space-y-4 text-xs">
                  <div>
                    <label className="block text-slate-400 font-bold uppercase mb-1">Invoice Total Amount (KSh)</label>
                    <input
                      type="number"
                      value={claimAmount}
                      onChange={(e) => setClaimAmount(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-teal-500 font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 font-bold uppercase mb-1">Diagnosis & Treatment details</label>
                    <textarea
                      value={claimDiagnosis}
                      onChange={(e) => setClaimDiagnosis(e.target.value)}
                      placeholder="e.g. Outpatient laboratory diagnostics malaria treatment..."
                      rows={3}
                      className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-teal-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 font-bold uppercase mb-1">Supporting Invoice Document</label>
                    <input
                      type="text"
                      value={claimDocument}
                      onChange={(e) => setClaimDocument(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-400 font-mono text-[10px]"
                      required
                    />
                  </div>

                  {claimSuccess && (
                    <div className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 p-2.5 rounded-lg">
                      Invoice successfully sent! Dispatch ID logged. Claim queued for adjudication.
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={claimLoading}
                    className="w-full py-2.5 bg-teal-600 hover:bg-teal-500 text-white font-bold rounded-lg text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {claimLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Dispatch Electronic Claim"}
                  </button>
                </form>
              </div>
            </div>

          </div>
        )}

      </main>

      <footer className="w-full border-t border-slate-900 py-6 text-center text-xs text-slate-600">
        © {new Date().getFullYear()} Afya Cover. Secure clinical pre-treatment portals.
      </footer>

      {/* Floating sandbox phone */}
      <SandboxPhone onDatabaseUpdate={handleMpesaSuccess} />

    </div>
  );
}
