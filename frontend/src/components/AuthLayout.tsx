import React from 'react';
import { Card } from './ui';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const FEATURES = [
  {
    icon: '⚡',
    title: 'Log transactions in seconds',
    description: 'One-click category chips, custom dates, and optional voice memos.',
  },
  {
    icon: '📊',
    title: 'See where every dollar goes',
    description: 'Live monthly budget burn, category breakdowns, and cash-flow trends.',
  },
  {
    icon: '✨',
    title: 'AI budget coaching',
    description: 'Personalized Gemini-powered advice tailored to your monthly target.',
  },
];

const AuthLayout: React.FC<AuthLayoutProps> = ({ title, subtitle, children, footer }) => {
  return (
    <div className="min-h-screen bg-gray-950 flex flex-col lg:grid lg:grid-cols-12">
      {/* Left Brand Panel (Desktop) */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-6 relative overflow-hidden bg-gradient-to-br from-gray-900 via-gray-950 to-indigo-950/60 border-r border-gray-800/80 p-12 flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-emerald-500 flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-indigo-950">
              F
            </div>
            <span className="text-xl font-bold tracking-tight text-white">FinLogix</span>
          </div>

          <div className="mt-14 max-w-md">
            <h1 className="text-3xl xl:text-4xl font-bold tracking-tight text-white leading-tight">
              Clarity over your personal cash flow.
            </h1>
            <p className="mt-3 text-sm text-gray-400 leading-relaxed">
              Track income and expenses effortlessly, stay ahead of your monthly budget, and
              turn spending patterns into smarter decisions.
            </p>
          </div>

          <div className="mt-10 space-y-5 max-w-md">
            {FEATURES.map((item) => (
              <div key={item.title} className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-gray-900/90 border border-gray-800 flex items-center justify-center text-base flex-shrink-0">
                  {item.icon}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-gray-100">{item.title}</h3>
                  <p className="text-xs text-gray-400 mt-0.5 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-gray-500">
          FinLogix · Personal Finance &amp; AI Budget Tracker
        </p>
      </div>

      {/* Right Form Area */}
      <div className="flex-1 lg:col-span-7 xl:col-span-6 flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          {/* Mobile Brand Header */}
          <div className="flex lg:hidden items-center justify-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-500 flex items-center justify-center text-white font-bold text-base">
              F
            </div>
            <span className="text-xl font-bold tracking-tight text-white">FinLogix</span>
          </div>

          <Card className="p-7 sm:p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold tracking-tight text-white">{title}</h2>
              <p className="text-sm text-gray-400 mt-1">{subtitle}</p>
            </div>

            {children}
          </Card>

          {footer && <div className="mt-6 text-center text-sm text-gray-400">{footer}</div>}
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
