'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, Shield, Users, LogOut, CheckCircle2, AlertCircle, FileText, Upload, Plus, Trash2, CreditCard, ChevronRight, Activity, TrendingUp, DollarSign, RefreshCw } from 'lucide-react';
import SandboxPhone from '../components/SandboxPhone';

export default function EmployerPortal() {
  const [user, setUser] = useState<any>(null);
  const [employer, setEmployer] = useState<any>(null);
  const [employees, setEmployees] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [dbUpdateTrigger, setDbUpdateTrigger] = useState(0);

  const triggerDbUpdate = () => {
    setDbUpdateTrigger((prev) => prev + 1);
  };

  // Auth Form State
  const [email, setEmail] = useState('hr@majisafi.co.ke');
  const [password, setPassword] = useState('hr123');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Add employee manual state
  const [empName, setEmpName] = useState('');
  const [empPhone, setEmpPhone] = useState('+2547');
  const [empID, setEmpID] = useState('');
  const [empIncome, setEmpIncome] = useState('35000');
  const [empError, setEmpError] = useState('');

  // Bulk Upload state
  const [csvPreview, setCsvPreview] = useState<any[]>([]);
  const [csvRawText, setCsvRawText] = useState('');
  const [bulkError, setBulkError] = useState('');
  const [bulkSuccess, setBulkSuccess] = useState(false);

  // Load Employer Data
  const loadEmployerData = async (employerId: string) => {
    try {
      // Refresh database tables
      const claimsRes = await fetch(`/api/claims?employerId=${employerId}`);
      const claimsData = await claimsRes.json();
      if (claimsData.success) {
        setClaims(claimsData.claims);
      }

      // Check auth state to extract employer company profile
      const authRes = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role: 'employer' })
      });
      const authData = await authRes.json();
      if (authData.success) {
        setUser(authData.user);
        
        // Fetch current database dump to extract employees linked to this employer
        const claimsListRes = await fetch('/api/claims'); // dummy read to trigger refresh
        const dumpRes = await fetch('/api/sha/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ checkOnly: true, nationalId: '12345678' }) // karanaj to read and fetch DB dump indirectly
        });
        const dumpData = await dumpRes.json();
        
        // Wait, how do we retrieve employees? Let's add an API route or simply do a fetch that contains them.
        // For the employer dashboard, we will do a POST query to get employer details and roster.
        // Let's call our auth check. We can also fetch the database file from the server.
        // Wait, since we need to fetch the roster of employees, let's call the auth login, which returns user.
        // What about the list of members? We can query a list of members.
        // Since we don't have a list endpoint, let's create a custom post inside `/api/sha/check` or auth, OR we can fetch it!
        // Wait, does `/api/claims` return employer claims? Yes.
        // Let's check how we retrieve employees. We can make a POST request to a new helper endpoint or modify `/api/sha/check` to return members!
        // Actually, we can fetch all members by requesting a check endpoint or auth endpoint.
        // Let's modify `/api/sha/check/route.ts` to return the full roster if requested by an employer, or we can write a clean query.
        // Let's check if we can query the database. Yes, we wrote `readDB()` in `db.ts` which runs on Next.js server.
        // Let's make sure we retrieve employer profile.
        // Let's create an API call that returns the members. Where can we do that?
        // We can do it inside `/api/sha/check` by sending `{ action: "list_roster", employerId }`.
        // Let's check if `/api/sha/check/route.ts` has a handler for `list_roster`. Oh, we didn't add it yet!
        // But wait! We can add it using `replace_file_content`!
        // Let's first inspect if we need it. Yes! Let's check `/api/sha/check/route.ts` and add `list_roster` support! That is extremely clean and keeps APIs focused.
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadRoster = async (employerId: string) => {
    try {
      const res = await fetch('/api/sha/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'list_roster', employerId })
      });
      const data = await res.json();
      if (data.success) {
        setEmployees(data.employees);
        setEmployer(data.employer);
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
        body: JSON.stringify({ email, password, role: 'employer' })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setUser(data.user);
        await loadRoster(data.user.id);
        await loadEmployerData(data.user.id);
      } else {
        setAuthError(data.error || 'Invalid credentials');
      }
    } catch (err) {
      setAuthError('Network error');
    } finally {
      setAuthLoading(false);
    }
  };

  // M-Pesa transaction successes
  useEffect(() => {
    const handleMpesaSuccess = (e: Event) => {
      setDbUpdateTrigger((prev) => prev + 1);
    };

    window.addEventListener('mpesa-stk-success', handleMpesaSuccess);
    return () => window.removeEventListener('mpesa-stk-success', handleMpesaSuccess);
  }, []);

  // Reload data on trigger
  useEffect(() => {
    if (user) {
      loadRoster(user.id);
      loadEmployerData(user.id);
    }
  }, [dbUpdateTrigger]);

  // Add individual employee manually
  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empName || !empID || !empPhone) {
      setEmpError('Please fill in all fields');
      return;
    }

    setEmpError('');
    try {
      const res = await fetch('/api/sha/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_employee_manual',
          employerId: user.id,
          name: empName,
          phone: empPhone,
          nationalId: empID,
          grossIncome: empIncome
        })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setEmpName('');
        setEmpPhone('+2547');
        setEmpID('');
        setDbUpdateTrigger((prev) => prev + 1);
      } else {
        setEmpError(data.error || 'Failed to add employee');
      }
    } catch (err) {
      setEmpError('Network error');
    }
  };

  // Bulk CSV Upload parsing
  const handleBulkUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setBulkError('');
    setBulkSuccess(false);

    if (!csvRawText.trim()) {
      setBulkError('Please paste some CSV data.');
      return;
    }

    try {
      const res = await fetch('/api/sha/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'bulk_upload_csv',
          employerId: user.id,
          csvText: csvRawText
        })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setBulkSuccess(true);
        setCsvRawText('');
        setDbUpdateTrigger((prev) => prev + 1);
      } else {
        setBulkError(data.error || 'CSV Ingestion Failed.');
      }
    } catch (e) {
      setBulkError('Network error.');
    }
  };

  const triggerGroupRemittance = () => {
    if (employees.length === 0) return;
    const totalAmount = employees.reduce((sum, emp) => sum + emp.contributionBand, 0);
    // Invoke M-Pesa STK Push on the simulator phone for the Employer group
    const event = new CustomEvent('mpesa-stk-push', {
      detail: {
        amount: totalAmount,
        title: `${employer?.companyName || 'Group'} SHIF Bill`,
        memberId: user.id, // employer account id
        type: 'SHIF_GROUP' // special type handled in STK
      }
    });
    window.dispatchEvent(event);
  };

  const totalBill = employees.reduce((sum, emp) => sum + emp.contributionBand, 0);
  const activeCount = employees.filter((emp) => emp.shaStatus === 'ACTIVE').length;
  const complianceRate = employees.length > 0 ? Math.round((activeCount / employees.length) * 100) : 100;

  if (!user) {
    // HR Login Page
    return (
      <div className="min-h-screen flex flex-col justify-between bg-slate-950 p-4 sm:p-6 lg:p-8">
        <header className="max-w-md w-full mx-auto flex items-center justify-between py-6">
          <Link href="/" className="flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Portals
          </Link>
        </header>

        <main className="max-w-md w-full mx-auto my-auto glass-panel p-8 rounded-2xl border border-slate-950 shadow-2xl">
          <div className="flex flex-col items-center mb-8">
            <div className="w-12 h-12 rounded-xl bg-amber-600 flex items-center justify-center shadow-lg shadow-amber-600/20 mb-3">
              <Shield className="w-6 h-6 text-white fill-current" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-100 tracking-tight">Employer Portal</h1>
            <p className="text-xs text-slate-400 mt-1 text-center">Manage corporate health schemes, reconcile rosters, and upload CSV lists.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 tracking-wider mb-1">
                HR Admin Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hr@company.co.ke"
                className="w-full bg-slate-900/60 border border-slate-800 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-amber-500 font-mono text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 tracking-wider mb-1">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-900/60 border border-slate-800 rounded-lg px-4 py-2.5 text-slate-200 focus:outline-none focus:border-amber-500 font-mono text-sm"
                required
              />
              <div className="text-[10px] text-slate-500 mt-1 leading-normal font-sans">
                *For quick demo, use <strong>hr@majisafi.co.ke</strong> and password <strong>hr123</strong>.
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
              className="w-full bg-amber-600 hover:bg-amber-500 text-white font-bold py-2.5 rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              {authLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : "HR Login"}
            </button>
          </form>
        </main>

        <footer className="max-w-md w-full mx-auto text-center text-[10px] text-slate-600 py-6">
          Afya Cover Statutory Remittance Manager, secure data vaults.
        </footer>
        
        {/* USSD sandbox */}
        <SandboxPhone onDatabaseUpdate={triggerDbUpdate} />
      </div>
    );
  }

  // HR Admin Roster Dashboard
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
              <Shield className="w-5 h-5 text-amber-500" />
              <span className="font-extrabold text-sm text-slate-200 uppercase">
                {employer?.companyName || 'Corporate'} <span className="text-amber-500">Group Portal</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <span className="text-xs font-bold text-slate-200 block">{user.name}</span>
              <span className="text-[10px] text-slate-500 font-mono">PIN: {employer?.kraPin}</span>
            </div>
            <button
              onClick={() => {
                setUser(null);
                setEmployer(null);
                setEmployees([]);
              }}
              className="p-2 bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* KPI Row cards */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
          
          <div className="glass-panel p-5 rounded-xl border border-slate-900 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Roster Count</span>
              <div className="text-2xl font-extrabold text-slate-100 mt-1">{employees.length} Staff</div>
              <span className="text-[10px] text-slate-500 mt-0.5 block">Managed corporate accounts</span>
            </div>
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
              <Users className="w-6 h-6 text-emerald-400" />
            </div>
          </div>

          <div className="glass-panel p-5 rounded-xl border border-slate-900 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Compliance Rate</span>
              <div className="text-2xl font-extrabold text-slate-100 mt-1">{complianceRate}%</div>
              <span className="text-[10px] text-slate-500 mt-0.5 block">{activeCount} staff ACTIVE this period</span>
            </div>
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
              <CheckCircle2 className={`w-6 h-6 ${complianceRate === 100 ? 'text-emerald-400' : 'text-amber-400'}`} />
            </div>
          </div>

          <div className="glass-panel p-5 rounded-xl border border-slate-900 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">August SHIF Bill</span>
              <div className="text-2xl font-extrabold text-emerald-400 mt-1">KSh {totalBill.toLocaleString()}</div>
              <span className="text-[10px] text-slate-500 mt-0.5 block">Due by 9th of next month</span>
            </div>
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
              <DollarSign className="w-6 h-6 text-emerald-400" />
            </div>
          </div>

          <div className="glass-panel p-5 rounded-xl border border-slate-900 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Roster Group Claims</span>
              <div className="text-2xl font-extrabold text-blue-400 mt-1">
                KSh {claims.reduce((s, c) => s + c.amount, 0).toLocaleString()}
              </div>
              <span className="text-[10px] text-slate-500 mt-0.5 block">{claims.length} claims filed across organization</span>
            </div>
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
              <TrendingUp className="w-6 h-6 text-blue-400" />
            </div>
          </div>

        </div>

        {/* Group Remittance & Invoicing section */}
        {complianceRate < 100 && (
          <div className="glass-panel p-6 rounded-2xl border border-slate-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 bg-amber-500/5">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-lg shrink-0 mt-0.5">
                <AlertCircle className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h4 className="font-bold text-slate-200 text-sm">Monthly statutory bill reconciliation required</h4>
                <p className="text-xs text-slate-400 mt-1 leading-normal max-w-xl">
                  Some employees in your organization show unpaid contributions for the current billing cycle. Pay the consolidated invoice below to activate coverage for your entire workforce.
                </p>
              </div>
            </div>
            <button
              onClick={triggerGroupRemittance}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs flex items-center gap-2 transition-colors cursor-pointer shadow-md pulse-emerald whitespace-nowrap"
            >
              <CreditCard className="w-4 h-4" /> Remit Bulk KSh {totalBill.toLocaleString()} (M-Pesa)
            </button>
          </div>
        )}

        {/* Main Panel grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left 2 Columns: Roster and uploads */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Roster list */}
            <div className="glass-panel p-5 rounded-2xl border border-slate-900">
              <div className="flex items-center justify-between mb-4 border-b border-slate-850 pb-3">
                <h3 className="font-bold text-slate-200 text-sm">Employee Roster</h3>
                <span className="text-[10px] font-bold bg-slate-900 border border-slate-800 px-2 py-0.5 text-slate-400 rounded-md">
                  Active headcount: {activeCount} / {employees.length}
                </span>
              </div>

              <div className="overflow-x-auto">
                {employees.length === 0 ? (
                  <p className="text-xs text-slate-500 italic p-6 text-center">Roster is empty. Register employees manually or upload staff in bulk via CSV.</p>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-850 text-slate-400">
                        <th className="py-2.5">Name</th>
                        <th>National ID</th>
                        <th>Phone</th>
                        <th>Declared Gross</th>
                        <th>SHIF Band</th>
                        <th>SHIF Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employees.map((emp: any) => (
                        <tr key={emp.id} className="border-b border-slate-900 text-slate-300 font-medium hover:bg-slate-900/10">
                          <td className="py-3 font-bold text-slate-100">{emp.name}</td>
                          <td className="font-mono">{emp.nationalId ? emp.nationalId.slice(0, 15) + '...' : 'Unregistered'}</td>
                          <td className="font-mono text-slate-400">{emp.phone || 'N/A'}</td>
                          <td>KSh {emp.grossIncome.toLocaleString()}</td>
                          <td className="font-semibold text-emerald-400">KSh {emp.contributionBand.toLocaleString()}/mo</td>
                          <td>
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                              emp.shaStatus === 'ACTIVE' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            }`}>
                              {emp.shaStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* CSV Ingestion */}
            <div className="glass-panel p-5 rounded-2xl border border-slate-900">
              <h3 className="font-bold text-slate-200 text-sm border-b border-slate-850 pb-2 mb-3">Bulk Employee Upload (CSV Ingestion)</h3>
              
              <form onSubmit={handleBulkUpload} className="space-y-4">
                <div className="text-xs text-slate-400 leading-normal">
                  Paste employee roster rows formatted as comma-separated values: <code className="text-emerald-400 font-mono text-[10px]">Name,NationalID,Phone,GrossIncome</code>. 
                  Each employee will be auto-assigned their SHIF contribution band.
                </div>

                {/* Preseeded CSV Example */}
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-900 font-mono text-[10px] text-slate-500 relative">
                  <span className="absolute top-2 right-2 text-[8px] bg-slate-900 border border-slate-800 text-slate-400 px-1 py-0.5 rounded">Demo CSV Paste</span>
                  John Kamau,40291039,+254711223344,45000<br />
                  Grace Mutua,39281039,+254722334455,80000<br />
                  David Mwangi,38192039,+254733445566,35000
                </div>

                <textarea
                  value={csvRawText}
                  onChange={(e) => setCsvRawText(e.target.value)}
                  placeholder="Paste CSV here (Name,NationalID,Phone,GrossIncome)..."
                  rows={4}
                  className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-amber-500"
                />

                {bulkSuccess && (
                  <div className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 p-2.5 rounded-lg">
                    Roster parsed successfully! Employees registered and contribution bands calculated. Check Roster.
                  </div>
                )}

                {bulkError && (
                  <div className="text-xs text-rose-500 bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-lg">
                    {bulkError}
                  </div>
                )}

                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-lg text-xs flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" /> Ingest Roster CSV
                </button>
              </form>
            </div>

          </div>

          {/* Right Column: Add Individual & Cost charts */}
          <div className="lg:col-span-1 space-y-6">
            
            {/* Add manual employee */}
            <div className="glass-panel p-5 rounded-2xl border border-slate-900">
              <h3 className="font-bold text-slate-200 text-sm border-b border-slate-850 pb-2 mb-3">Add Employee Manually</h3>
              
              <form onSubmit={handleAddEmployee} className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-400 font-bold uppercase mb-1">Full Name</label>
                  <input
                    type="text"
                    value={empName}
                    onChange={(e) => setEmpName(e.target.value)}
                    placeholder="e.g. Samuel Okoth"
                    className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-400 font-bold uppercase mb-1">National ID</label>
                    <input
                      type="text"
                      value={empID}
                      onChange={(e) => setEmpID(e.target.value)}
                      placeholder="e.g. 98765432"
                      className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-amber-500 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 font-bold uppercase mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={empPhone}
                      onChange={(e) => setEmpPhone(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-amber-500 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-400 font-bold uppercase mb-1">Gross Salary (KSh /mo)</label>
                  <input
                    type="number"
                    value={empIncome}
                    onChange={(e) => setEmpIncome(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200 focus:outline-none focus:border-amber-500 font-bold"
                  />
                </div>

                {empError && (
                  <div className="text-[10px] text-rose-500">
                    {empError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-2 bg-slate-900 hover:bg-amber-600 hover:text-white border border-slate-850 text-slate-200 font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4 text-amber-500" /> Register Staff Member
                </button>
              </form>
            </div>

            {/* Custom Visual SVG cost chart */}
            <div className="glass-panel p-5 rounded-2xl border border-slate-900">
              <h3 className="font-bold text-slate-200 text-sm border-b border-slate-850 pb-2 mb-4">Organization Claims Analytics</h3>
              
              {/* SVG mock bar chart */}
              <div className="w-full h-44 bg-slate-950/60 rounded-lg p-2 border border-slate-900/60 flex flex-col justify-between">
                <div className="flex-1 flex items-end justify-between px-4 pb-2 border-b border-slate-850 gap-4">
                  {/* May */}
                  <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <div className="w-full bg-slate-800 hover:bg-slate-700 rounded-t h-[40%]" title="May: KSh 25,000"></div>
                    <span className="text-[9px] text-slate-500">May</span>
                  </div>
                  {/* June */}
                  <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <div className="w-full bg-slate-800 hover:bg-slate-700 rounded-t h-[60%]" title="June: KSh 42,000"></div>
                    <span className="text-[9px] text-slate-500">Jun</span>
                  </div>
                  {/* July */}
                  <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <div className="w-full bg-amber-500 hover:bg-amber-400 rounded-t h-[85%]" title="July (Current): KSh 64,500"></div>
                    <span className="text-[9px] text-amber-400 font-bold">Jul</span>
                  </div>
                </div>
                <div className="flex justify-between items-center text-[10px] text-slate-500 mt-2 px-1">
                  <span>Legend: Group claim payouts</span>
                  <span className="font-bold text-slate-300">Peak: Jul (KSh 64k)</span>
                </div>
              </div>
            </div>

          </div>

        </div>

      </main>

      <footer className="w-full border-t border-slate-900 py-6 text-center text-xs text-slate-600">
        © {new Date().getFullYear()} Afya Cover. Secure corporate dashboard logs.
      </footer>

      {/* Floating phone USSD */}
      <SandboxPhone onDatabaseUpdate={triggerDbUpdate} />

    </div>
  );
}
