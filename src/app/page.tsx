'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Shield, Users, Stethoscope, FileText, CheckCircle2, ChevronRight, Activity, Smartphone, Heart } from 'lucide-react';
import SandboxPhone from './components/SandboxPhone';

export default function Home() {
  const [dbUpdateTrigger, setDbUpdateTrigger] = useState(0);

  const triggerDbUpdate = () => {
    setDbUpdateTrigger((prev) => prev + 1);
  };

  const portalCards = [
    {
      title: "Individual Member Portal",
      description: "Verify SHIF registration, calculate contribution band, top up with private cover, file/track claims, and consult doctors via telemedicine.",
      icon: <Users className="w-8 h-8 text-emerald-400" />,
      href: "/member",
      badge: "SHA/SHIF Ready",
      color: "emerald"
    },
    {
      title: "Employer / HR Admin Portal",
      description: "Manage group rosters, upload employees in bulk (CSV), reconcile monthly statutory remittances, and track compliance metrics.",
      icon: <Shield className="w-8 h-8 text-amber-400" />,
      href: "/employer",
      badge: "Compliance-First",
      color: "amber"
    },
    {
      title: "Healthcare Provider Portal",
      description: "Pre-treatment status checker to verify patients' active SHIF + supplementary cover, and direct electronic claim dispatch.",
      icon: <Stethoscope className="w-8 h-8 text-teal-400" />,
      href: "/provider",
      badge: "Read-Only / Submit",
      color: "teal"
    },
    {
      title: "Insurer Adjudication Portal",
      description: "Adjudication dashboard for claims review, PDF receipt verification, status triggers (Approve/Reject), and immutable audit trail logs.",
      icon: <FileText className="w-8 h-8 text-blue-400" />,
      href: "/admin",
      badge: "Ops Panel",
      color: "blue"
    }
  ];

  return (
    <div className="min-h-screen flex flex-col justify-between relative overflow-hidden bg-slate-950">
      
      {/* Top Header */}
      <header className="w-full border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center shadow-md shadow-emerald-600/20">
              <Heart className="w-5 h-5 text-white fill-current" />
            </div>
            <div>
              <span className="font-extrabold text-lg text-slate-100 tracking-tight">AFYA<span className="text-emerald-500">COVER</span></span>
              <span className="text-[10px] block text-slate-400 font-medium -mt-1">Kenya Insurtech MVP</span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-semibold text-slate-400">
            <span className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 px-2.5 py-1 rounded-full text-amber-500 pulse-gold">
              <Activity className="w-3.5 h-3.5" />
              Remittance Deadline: Aug 9th
            </span>
            <span className="hidden sm:inline bg-emerald-950/50 border border-emerald-800/40 text-emerald-400 px-2.5 py-1 rounded-full">
              SHIF contribution rate: 2.75%
            </span>
          </div>
        </div>
      </header>

      {/* Hero / Main Section */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 flex flex-col items-center justify-center z-10">
        
        {/* Pitch banner */}
        <div className="text-center max-w-3xl mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold px-3.5 py-1.5 rounded-full mb-4">
            <Shield className="w-3.5 h-3.5" />
            NHIF replacement (SHA/SHIF) October 2024 compliant
          </div>
          
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-slate-100 tracking-tight leading-tight">
            Digital Health Insurance <br className="hidden md:inline" />
            <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300 bg-clip-text text-transparent">
              Enrollment & Claims Platform
            </span>
          </h1>
          
          <p className="mt-5 text-base sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
            A secure portal for formal/informal individuals and employer groups. Seamlessly verify SHIF status, top up with private telemedicine policies, and adjudicate claims with an immutable audit log.
          </p>

          <div className="mt-8 flex flex-wrap gap-3 justify-center text-xs text-slate-400">
            <span className="flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 rounded-md border border-slate-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Kenya Data Protection Act 2019 encrypted
            </span>
            <span className="flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 rounded-md border border-slate-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              M-Pesa Daraja payment loop sandbox
            </span>
            <span className="flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 rounded-md border border-slate-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              USSD fallback dialer simulation
            </span>
          </div>
        </div>

        {/* Portal selection Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-5xl">
          {portalCards.map((card) => (
            <Link key={card.title} href={card.href} className="group">
              <div className={`glass-panel glass-card p-6 rounded-2xl h-full flex flex-col justify-between cursor-pointer border border-slate-800/80 transition-all ${
                card.color === 'emerald' ? 'hover:border-emerald-500/30' :
                card.color === 'amber' ? 'hover:border-amber-500/30' :
                card.color === 'teal' ? 'hover:border-teal-500/30' : 'hover:border-blue-500/30'
              }`}>
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`p-3 rounded-xl bg-slate-900 border border-slate-800`}>
                      {card.icon}
                    </div>
                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${
                      card.color === 'emerald' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                      card.color === 'amber' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                      card.color === 'teal' ? 'bg-teal-500/10 text-teal-400 border border-teal-500/20' :
                      'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                    }`}>
                      {card.badge}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-100 group-hover:text-emerald-400 transition-colors">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                    {card.description}
                  </p>
                </div>
                <div className="mt-6 flex items-center gap-1 text-sm font-semibold text-emerald-400 group-hover:translate-x-1.5 transition-transform duration-300 self-start">
                  Enter Portal <ChevronRight className="w-4 h-4" />
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* Feature quick details */}
        <div className="mt-16 max-w-4xl w-full glass-panel glass-panel-light p-6 rounded-2xl border border-slate-900">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 text-center sm:text-left">
            How to Test this MVP System
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
            <div className="flex flex-col gap-1">
              <span className="font-bold text-slate-200">1. Onboard / Register</span>
              <p className="text-xs text-slate-400 leading-relaxed">
                Log in or sign up in the Member portal, go through the SHA onboarding flow (inputs get encrypted in our local JSON db).
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-bold text-slate-200">2. Pay Premiums & File</span>
              <p className="text-xs text-slate-400 leading-relaxed">
                Buy supplementary coverage. Trigger the M-Pesa PIN prompt overlay on the sidebar phone, complete it, and upload a claim.
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-bold text-slate-200">3. Adjudicate & Check USSD</span>
              <p className="text-xs text-slate-400 leading-relaxed">
                Approve the claim in the Adjudicator portal. Open the sidebar phone SMS inbox to verify the instant status notification!
              </p>
            </div>
          </div>
        </div>

      </main>

      {/* Footer System Status Bar */}
      <footer className="w-full border-t border-slate-900 bg-slate-950 py-6 text-center text-xs text-slate-500 z-10">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 pulse-emerald"></span>
            <span>M-Pesa STK Push Sandbox Loop: <strong className="text-emerald-400">ACTIVE</strong></span>
            <span className="mx-2 text-slate-800">|</span>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 pulse-emerald"></span>
            <span>USSD Gateway Mock: <strong className="text-emerald-400">ONLINE</strong></span>
          </div>
          <div>
            © {new Date().getFullYear()} Afya Cover. Local Sandbox Persistence: <strong className="text-slate-400">db.json</strong>
          </div>
        </div>
      </footer>

      {/* Sidebar Phone Simulator */}
      <SandboxPhone onDatabaseUpdate={triggerDbUpdate} />

    </div>
  );
}
