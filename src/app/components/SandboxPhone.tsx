'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Phone, MessageSquare, Send, X, Smartphone, User, RefreshCw, Bell, CreditCard, CheckCircle, AlertTriangle } from 'lucide-react';

interface SandboxPhoneProps {
  onDatabaseUpdate?: () => void;
}

export default function SandboxPhone({ onDatabaseUpdate }: SandboxPhoneProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'ussd' | 'sms'>('ussd');
  
  // Profile selector
  const [selectedProfile, setSelectedProfile] = useState({
    name: 'Karanja Njoroge (Member)',
    phone: '+254712345678',
    role: 'member'
  });

  const profiles = [
    { name: 'Karanja Njoroge (Member)', phone: '+254712345678', role: 'member' },
    { name: 'Amina Omondi (Member)', phone: '+254798765432', role: 'member' },
    { name: 'Maji HR Admin (Employer)', phone: '+254733000003', role: 'employer' },
    { name: 'Custom Tester', phone: '+254700000000', role: 'member' }
  ];

  // USSD State
  const [dialCode, setDialCode] = useState('*384*12#');
  const [isDialed, setIsDialed] = useState(false);
  const [ussdScreenText, setUssdScreenText] = useState('');
  const [ussdInput, setUssdInput] = useState('');
  const [ussdSessionText, setUssdSessionText] = useState(''); // concatenates inputs: e.g. "1*123"
  const [isUssdLoading, setIsUssdLoading] = useState(false);

  // SMS Inbox State
  const [smsMessages, setSmsMessages] = useState<Array<{ id: string; time: string; sender: string; message: string }>>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // M-Pesa STK Simulator Modal
  const [stkPushActive, setStkPushActive] = useState(false);
  const [stkData, setStkData] = useState<{ amount: number; title: string; memberId: string; type: string; planTier?: string } | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [stkStatus, setStkStatus] = useState<'idle' | 'processing' | 'success' | 'failed'>('idle');
  const [stkError, setStkError] = useState('');

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Poll Audit logs to translate into SMS alerts
  const fetchSMSLogs = async () => {
    try {
      const res = await fetch('/api/claims'); // just triggers DB read
      const auditRes = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '+254711000001', role: 'admin' }) // dummy read
      });
      // We can also make a general fetch for the DB audit logs. Let's fetch claims to read the logs in the background.
      // Better: we implement a simple route or query. Since we can't write a custom admin check route yet, we can fetch all claims to force update.
      // Wait, let's load audit logs via an API. Let's check claims status or create a fetch for audit logs.
      // To be safe, we can read claims and mock the matching logs since the database updates write to db.json.
      // Let's read `/api/claims` which returns claims, but we want audit logs!
      // Let's create an API endpoint specifically for pulling audit logs, OR we can fetch them from claims history or list of contributions!
      // Let's look at the database audit logs. Let's add a small API route or fetch contributions to display updates.
      // Actually, let's just make a GET request to `/api/claims` and since we can modify APIs, let's look up all recent contributions and claims to generate SMS.
      const claimsRes = await fetch('/api/claims');
      const { claims = [] } = await claimsRes.json();
      
      // Let's fetch all contributions/remittances
      const mockSMSList: Array<{ id: string; time: string; sender: string; message: string }> = [];

      // Add default welcome SMS
      mockSMSList.push({
        id: 'welcome',
        time: 'Today, 12:00 PM',
        sender: 'AFYA COVER',
        message: 'Welcome to Afya Cover. Your digital gateway to Kenya\'s Social Health Authority (SHA/SHIF) and supplementary cover.'
      });

      // Generate SMS from claims
      claims.forEach((c: any) => {
        c.statusHistory.forEach((h: any, idx: number) => {
          const time = new Date(h.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          if (h.status === 'SUBMITTED' && idx === 0) {
            mockSMSList.push({
              id: `${c.id}_sub`,
              time,
              sender: 'AFYA COVER',
              message: `Dear Member, your claim ${c.id} for KSh ${c.amount.toLocaleString()} at ${c.providerName} has been received and is UNDER REVIEW.`
            });
          } else if (h.status === 'APPROVED') {
            mockSMSList.push({
              id: `${c.id}_app`,
              time,
              sender: 'AFYA COVER',
              message: `CLAIM APPROVED: Claim ${c.id} of KSh ${c.amount.toLocaleString()} at ${c.providerName} has been approved. Status: ${h.comment}`
            });
          } else if (h.status === 'REJECTED') {
            mockSMSList.push({
              id: `${c.id}_rej`,
              time,
              sender: 'AFYA COVER',
              message: `CLAIM REJECTED: Claim ${c.id} of KSh ${c.amount.toLocaleString()} has been rejected. Reason: ${h.comment}`
            });
          } else if (h.status === 'PAID') {
            mockSMSList.push({
              id: `${c.id}_paid`,
              time,
              sender: 'AFYA COVER',
              message: `CLAIM PAID: KSh ${c.amount.toLocaleString()} has been sent to your provider (${c.providerName}) for Claim ${c.id}.`
            });
          }
        });
      });

      // Let's sort SMS messages by time/ID
      setSmsMessages(mockSMSList.reverse());
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchSMSLogs();
    const interval = setInterval(fetchSMSLogs, 5000);
    return () => clearInterval(interval);
  }, []);

  // Listen to local M-Pesa push custom events
  useEffect(() => {
    const handleMpesaStk = (e: Event) => {
      const customEvent = e as CustomEvent;
      setStkData(customEvent.detail);
      setStkPushActive(true);
      setPinInput('');
      setStkStatus('idle');
      setStkError('');
    };

    window.addEventListener('mpesa-stk-push', handleMpesaStk);
    return () => window.removeEventListener('mpesa-stk-push', handleMpesaStk);
  }, []);

  const handleDial = async () => {
    if (dialCode !== '*384*12#') {
      alert('Valid USSD code is *384*12#');
      return;
    }
    setIsDialed(true);
    setIsUssdLoading(true);
    setUssdSessionText('');
    setUssdScreenText('');

    try {
      const res = await fetch('/api/ussd', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: '',
          phoneNumber: selectedProfile.phone.replace('+', ''),
          sessionId: `sess_${Date.now()}`
        })
      });
      const data = await res.text();
      setUssdScreenText(data.replace(/^(CON|END)\s*/, ''));
    } catch (err) {
      setUssdScreenText('END Connection error. Please try again.');
    } finally {
      setIsUssdLoading(false);
    }
  };

  const handleUssdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ussdInput.trim()) return;

    setIsUssdLoading(true);
    const nextSessionText = ussdSessionText ? `${ussdSessionText}*${ussdInput.trim()}` : ussdInput.trim();
    setUssdSessionText(nextSessionText);
    const currentInput = ussdInput;
    setUssdInput('');

    try {
      const res = await fetch('/api/ussd', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: nextSessionText,
          phoneNumber: selectedProfile.phone.replace('+', ''),
          sessionId: `sess_${Date.now()}`
        })
      });
      const data = await res.text();
      setUssdScreenText(data.replace(/^(CON|END)\s*/, ''));

      if (data.startsWith('END')) {
        setTimeout(() => {
          setIsDialed(false);
          setUssdSessionText('');
          if (onDatabaseUpdate) onDatabaseUpdate();
          fetchSMSLogs();
        }, 4000);
      }
    } catch (err) {
      setUssdScreenText('END Error processing USSD request.');
    } finally {
      setIsUssdLoading(false);
    }
  };

  const handleUssdCancel = () => {
    setIsDialed(false);
    setUssdSessionText('');
    setUssdInput('');
  };

  // M-Pesa STK processing simulation
  const handleStkPinSubmit = async (forceFail: boolean = false) => {
    if (!forceFail && pinInput.length < 4) {
      setStkError('Enter 4-digit PIN');
      return;
    }

    setStkStatus('processing');
    setStkError('');

    try {
      const res = await fetch('/api/payments/stk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: stkData?.memberId,
          amount: stkData?.amount,
          type: stkData?.type,
          planTier: stkData?.planTier,
          forceFail: forceFail
        })
      });
      const data = await res.json();

      if (data.success) {
        setStkStatus('success');
        setTimeout(() => {
          setStkPushActive(false);
          if (onDatabaseUpdate) onDatabaseUpdate();
          fetchSMSLogs();
          // Dispatch a success callback event
          window.dispatchEvent(new CustomEvent('mpesa-stk-success', { detail: data }));
        }, 2000);
      } else {
        setStkStatus('failed');
        setStkError(data.error || 'Transaction Failed');
        setTimeout(() => {
          setStkPushActive(false);
          window.dispatchEvent(new CustomEvent('mpesa-stk-failed', { detail: data }));
        }, 2000);
      }
    } catch (e) {
      setStkStatus('failed');
      setStkError('Network error');
      setTimeout(() => setStkPushActive(false), 2000);
    }
  };

  return (
    <>
      {/* Floating Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 z-40 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full p-4 shadow-xl border border-emerald-400/20 transition-all flex items-center gap-2 cursor-pointer group"
      >
        <Smartphone className="w-6 h-6 animate-bounce" />
        <span className="max-w-0 overflow-hidden group-hover:max-w-xs transition-all duration-300 font-medium whitespace-nowrap">
          Open Sandbox Mobile Simulator
        </span>
        {smsMessages.length > 1 && (
          <span className="absolute -top-1 -right-1 bg-amber-500 text-slate-950 text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center border-2 border-slate-950">
            {smsMessages.length - 1}
          </span>
        )}
      </button>

      {/* Phone Drawer Sidebar */}
      <div
        className={`fixed top-0 right-0 h-full w-[400px] z-50 glass-panel shadow-2xl transition-transform duration-500 border-l border-slate-800/80 flex flex-col ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/60">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-emerald-500" />
            <h3 className="font-semibold text-slate-200">Kenyan Market Sandbox</h3>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="p-1 hover:bg-slate-800 rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Profile Dialing Switcher */}
        <div className="p-3 bg-slate-950/80 border-b border-slate-900 text-xs">
          <div className="text-slate-400 mb-1 flex items-center gap-1">
            <User className="w-3.5 h-3.5 text-emerald-500" />
            Simulated Dialing Profile (Caller ID)
          </div>
          <select
            value={selectedProfile.phone}
            onChange={(e) => {
              const prof = profiles.find((p) => p.phone === e.target.value);
              if (prof) setSelectedProfile(prof);
            }}
            className="w-full bg-slate-900 border border-slate-800 text-slate-200 rounded p-1.5 focus:outline-none focus:border-emerald-500"
          >
            {profiles.map((p) => (
              <option key={p.phone} value={p.phone}>
                {p.name} ({p.phone})
              </option>
            ))}
          </select>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-800 text-sm">
          <button
            onClick={() => setActiveTab('ussd')}
            className={`flex-1 py-3 text-center border-b-2 font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              activeTab === 'ussd'
                ? 'border-emerald-500 text-emerald-400 bg-emerald-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/20'
            }`}
          >
            <Phone className="w-4 h-4" />
            USSD Dialer (*384*12#)
          </button>
          <button
            onClick={() => setActiveTab('sms')}
            className={`flex-1 py-3 text-center border-b-2 font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              activeTab === 'sms'
                ? 'border-emerald-500 text-emerald-400 bg-emerald-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/20'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            SMS Inbox ({smsMessages.length})
          </button>
        </div>

        {/* Simulator Screen Area */}
        <div className="flex-1 overflow-y-auto p-4 bg-slate-950/40 relative flex flex-col justify-between">
          
          {/* USSD SCREEN TAB */}
          {activeTab === 'ussd' && (
            <div className="flex-1 flex flex-col justify-between h-full">
              {!isDialed ? (
                // DIALPAD MODE
                <div className="my-auto text-center flex flex-col items-center">
                  <div className="w-20 h-20 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 mb-6 shadow-inner">
                    <Smartphone className="w-10 h-10 text-emerald-500" />
                  </div>
                  
                  <div className="mb-8">
                    <input
                      type="text"
                      value={dialCode}
                      onChange={(e) => setDialCode(e.target.value)}
                      className="bg-transparent text-3xl font-mono text-center tracking-widest text-slate-100 focus:outline-none w-full"
                    />
                    <div className="text-xs text-slate-500 mt-2">Dial code for Afya Cover USSD portal</div>
                  </div>

                  <button
                    onClick={handleDial}
                    className="w-16 h-16 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer"
                  >
                    <Phone className="w-7 h-7 fill-current" />
                  </button>
                </div>
              ) : (
                // INTERACTIVE SCREEN MODE
                <div className="bg-neutral-900/90 border-2 border-neutral-800 rounded-lg p-5 flex-1 flex flex-col justify-between font-mono text-sm text-lime-400 shadow-2xl relative min-h-[300px]">
                  
                  {isUssdLoading ? (
                    <div className="absolute inset-0 bg-neutral-900/80 flex flex-col items-center justify-center rounded-lg gap-2 text-lime-400">
                      <RefreshCw className="w-8 h-8 animate-spin" />
                      <span>Sending request...</span>
                    </div>
                  ) : null}

                  {/* USSD Output text */}
                  <div className="whitespace-pre-wrap leading-relaxed flex-1">
                    {ussdScreenText}
                  </div>

                  {/* Input field or close message */}
                  {!ussdScreenText.includes('END') && (
                    <form onSubmit={handleUssdSubmit} className="mt-4 pt-3 border-t border-neutral-800 flex items-center gap-2">
                      <input
                        type="text"
                        value={ussdInput}
                        onChange={(e) => setUssdInput(e.target.value)}
                        placeholder="Enter option..."
                        className="bg-neutral-950 border border-neutral-800 text-lime-400 font-mono rounded px-3 py-1.5 focus:outline-none focus:border-lime-500 flex-1"
                        autoFocus
                      />
                      <button
                        type="submit"
                        className="p-2 bg-neutral-800 hover:bg-neutral-700 text-lime-400 rounded cursor-pointer transition-colors"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  )}

                  {/* USSD Buttons */}
                  <div className="flex gap-3 justify-end mt-4 pt-3 border-t border-neutral-800/50 text-xs">
                    <button
                      type="button"
                      onClick={handleUssdCancel}
                      className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-400 rounded cursor-pointer transition-colors"
                    >
                      {ussdScreenText.includes('END') ? 'Dismiss' : 'Cancel'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SMS INBOX TAB */}
          {activeTab === 'sms' && (
            <div className="flex-1 flex flex-col gap-3">
              {smsMessages.length === 0 ? (
                <div className="my-auto text-center text-slate-500 flex flex-col items-center gap-2">
                  <MessageSquare className="w-8 h-8 text-slate-600" />
                  <p>SMS inbox empty.</p>
                </div>
              ) : (
                smsMessages.map((sms) => (
                  <div key={sms.id} className="bg-slate-900/90 border border-slate-800/80 rounded-lg p-3.5 shadow-md flex flex-col gap-1 transition-all hover:bg-slate-800/30">
                    <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
                      <span className="text-emerald-500 font-bold flex items-center gap-1">
                        <Bell className="w-3 h-3" />
                        {sms.sender}
                      </span>
                      <span>{sms.time}</span>
                    </div>
                    <p className="text-sm text-slate-200 leading-relaxed mt-1">
                      {sms.message}
                    </p>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>
          )}

        </div>

        {/* Dynamic M-Pesa STK Push Overlay (Wow Factor!) */}
        {stkPushActive && stkData && (
          <div className="absolute inset-0 bg-slate-950/95 z-50 flex flex-col items-center justify-center p-6 animate-in fade-in slide-in-from-bottom duration-300">
            <div className="w-full max-w-sm bg-neutral-900 border border-neutral-800 rounded-xl p-5 shadow-2xl flex flex-col items-center">
              
              {/* Safaricom Branding */}
              <div className="flex items-center gap-1.5 mb-5 bg-[#4c9d2f] text-white px-3 py-1 rounded-full text-xs font-bold font-sans">
                <CreditCard className="w-3.5 h-3.5" />
                M-PESA STK PUSH
              </div>

              {stkStatus === 'idle' && (
                <>
                  <h4 className="text-center font-bold text-lg text-slate-100 mb-2">
                    Pay {stkData.title}
                  </h4>
                  <div className="text-3xl font-extrabold text-emerald-400 mb-6 tracking-tight">
                    KSh {stkData.amount.toLocaleString()}
                  </div>

                  <p className="text-xs text-slate-400 text-center mb-5 leading-relaxed">
                    Confirm payment to Afya Cover. Enter your 4-digit M-Pesa SIM PIN to authorize the STK Push transaction.
                  </p>

                  <input
                    type="password"
                    maxLength={4}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="• • • •"
                    className="w-32 bg-slate-950 border-2 border-slate-800 rounded-lg py-2.5 text-center text-xl font-bold tracking-widest text-emerald-500 focus:outline-none focus:border-emerald-500 mb-6"
                  />

                  {stkError && (
                    <div className="text-xs text-rose-500 mb-4 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {stkError}
                    </div>
                  )}

                  <div className="flex gap-3 w-full">
                    <button
                      onClick={() => handleStkPinSubmit(true)}
                      className="flex-1 py-2.5 bg-neutral-800 hover:bg-neutral-700 text-rose-500 hover:text-rose-400 font-medium rounded-lg text-sm transition-colors cursor-pointer"
                    >
                      Cancel / Reject
                    </button>
                    <button
                      onClick={() => handleStkPinSubmit(false)}
                      className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg text-sm transition-all shadow-md hover:shadow-emerald-500/10 cursor-pointer"
                    >
                      Authorize PIN
                    </button>
                  </div>
                </>
              )}

              {stkStatus === 'processing' && (
                <div className="py-8 flex flex-col items-center gap-4 text-center">
                  <RefreshCw className="w-12 h-12 text-emerald-500 animate-spin" />
                  <div>
                    <h5 className="font-semibold text-slate-200">Processing STK Push...</h5>
                    <p className="text-xs text-slate-400 mt-1">Verifying PIN and checking wallet balance.</p>
                  </div>
                </div>
              )}

              {stkStatus === 'success' && (
                <div className="py-8 flex flex-col items-center gap-4 text-center">
                  <CheckCircle className="w-16 h-16 text-emerald-500 animate-bounce" />
                  <div>
                    <h5 className="font-bold text-emerald-400 text-lg">Transaction Authorized!</h5>
                    <p className="text-xs text-slate-300 mt-1">Payment successfully debited from M-Pesa.</p>
                  </div>
                </div>
              )}

              {stkStatus === 'failed' && (
                <div className="py-8 flex flex-col items-center gap-4 text-center">
                  <AlertTriangle className="w-16 h-16 text-rose-500" />
                  <div>
                    <h5 className="font-bold text-rose-500 text-lg">Transaction Cancelled</h5>
                    <p className="text-xs text-slate-300 mt-1">{stkError || 'STK Push failed or timed out.'}</p>
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

      </div>
    </>
  );
}
