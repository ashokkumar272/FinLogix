import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import InputField from '../components/InputField';
import { authService } from '../services/authService';
import { INCOME_TYPES } from '../types/user';
import {
  PASSWORD_RULES,
  firstFailedPasswordRule,
  formatCurrency,
  getInitials,
  parseServerDate,
} from '../utils/format';
import {
  Alert,
  Card,
  CardHeader,
  PageHeader,
  PageLoader,
  buttonClass,
} from '../components/ui';

const UserProfile: React.FC = () => {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const budgetInputRef = useRef<HTMLInputElement | null>(null);

  // 1. Budget preferences state
  const [budgetForm, setBudgetForm] = useState({
    budget_goal: '',
    income_type: '',
  });
  const [budgetSaving, setBudgetSaving] = useState(false);
  const [budgetStatus, setBudgetStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // 2. Personal info state
  const [personalForm, setPersonalForm] = useState({
    name: '',
    email: '',
    phone_number: '',
  });
  const [personalSaving, setPersonalSaving] = useState(false);
  const [personalStatus, setPersonalStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // 3. Security / password state
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setBudgetForm({
        budget_goal:
          user.budget_goal !== undefined && user.budget_goal !== null
            ? String(user.budget_goal)
            : '',
        income_type: user.income_type || '',
      });
      setPersonalForm({
        name: user.name || '',
        email: user.email || '',
        phone_number: user.phone_number || '',
      });
    }
  }, [user]);

  // Smoothly focus budget input when arriving via /profile#budget
  useEffect(() => {
    if (location.hash === '#budget') {
      const el = document.getElementById('budget');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.setTimeout(() => budgetInputRef.current?.focus(), 200);
    }
  }, [location.hash]);

  if (!user) {
    return <PageLoader label="Loading profile..." />;
  }

  const handleBudgetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBudgetStatus(null);

    const parsedGoal =
      budgetForm.budget_goal.trim() === '' ? undefined : Number(budgetForm.budget_goal);

    if (parsedGoal !== undefined && (Number.isNaN(parsedGoal) || parsedGoal < 0)) {
      setBudgetStatus({
        type: 'error',
        text: 'Enter a valid non-negative monthly budget amount.',
      });
      return;
    }

    setBudgetSaving(true);
    try {
      const response = await authService.updateProfile({
        name: user.name,
        email: user.email,
        phone_number: user.phone_number || undefined,
        income_type: budgetForm.income_type || undefined,
        budget_goal: parsedGoal,
      });
      setUser(response.user);
      setBudgetStatus({
        type: 'success',
        text: 'Budget preferences saved.',
      });
    } catch (err: any) {
      console.error('Budget update error:', err);
      setBudgetStatus({
        type: 'error',
        text: err.response?.data?.error || 'Failed to save budget preferences.',
      });
    } finally {
      setBudgetSaving(false);
    }
  };

  const handlePersonalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPersonalStatus(null);

    if (!personalForm.name.trim() || !personalForm.email.trim()) {
      setPersonalStatus({
        type: 'error',
        text: 'Full name and email address are required.',
      });
      return;
    }

    setPersonalSaving(true);
    try {
      const response = await authService.updateProfile({
        name: personalForm.name.trim(),
        email: personalForm.email.trim(),
        phone_number: personalForm.phone_number.trim() || undefined,
        income_type: user.income_type || undefined,
        budget_goal: user.budget_goal,
      });
      setUser(response.user);
      setPersonalStatus({
        type: 'success',
        text: 'Personal information updated.',
      });
    } catch (err: any) {
      console.error('Profile update error:', err);
      setPersonalStatus({
        type: 'error',
        text: err.response?.data?.error || 'Failed to update personal information.',
      });
    } finally {
      setPersonalSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordStatus(null);

    if (!passwordForm.current_password) {
      setPasswordStatus({
        type: 'error',
        text: 'Please enter your current password.',
      });
      return;
    }

    const failedRule = firstFailedPasswordRule(passwordForm.new_password);
    if (failedRule) {
      setPasswordStatus({ type: 'error', text: failedRule });
      return;
    }

    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setPasswordStatus({
        type: 'error',
        text: 'New passwords do not match.',
      });
      return;
    }

    setPasswordSaving(true);
    try {
      await authService.changePassword({
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password,
      });
      setPasswordForm({
        current_password: '',
        new_password: '',
        confirm_password: '',
      });
      setPasswordStatus({
        type: 'success',
        text: 'Password changed successfully.',
      });
    } catch (err: any) {
      console.error('Password change error:', err);
      setPasswordStatus({
        type: 'error',
        text: err.response?.data?.error || 'Failed to change password.',
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  const memberSince = user.created_at
    ? parseServerDate(user.created_at).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      })
    : null;

  const incomeTypeLabel = INCOME_TYPES.find((t) => t.value === user.income_type)?.label;
  const passwordsEntered = Boolean(
    passwordForm.new_password && passwordForm.confirm_password
  );
  const passwordsMatch =
    passwordsEntered && passwordForm.new_password === passwordForm.confirm_password;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader
        title="Profile & Settings"
        subtitle="Manage your monthly budget target, account details, and security"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Identity Summary Card */}
        <Card className="p-6 lg:col-span-4 space-y-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500/30 to-emerald-500/30 border border-indigo-500/40 text-slate-950 text-lg font-bold flex items-center justify-center flex-shrink-0">
              {getInitials(user.name)}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-950 truncate">{user.name}</h2>
              <p className="text-xs text-slate-600 truncate">{user.email}</p>
              {memberSince && (
                <p className="text-[11px] text-slate-500 mt-1">
                  Member since {memberSince}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-slate-200 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Monthly budget</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {user.budget_goal && user.budget_goal > 0
                  ? formatCurrency(user.budget_goal)
                  : 'Not set'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Primary income</span>
              <span className="font-medium text-slate-800">
                {incomeTypeLabel || 'Not specified'}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={handleSignOut}
              className={buttonClass('danger', 'md', 'w-full')}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.8}
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                />
              </svg>
              Sign out
            </button>
          </div>
        </Card>

        {/* Right Settings Cards */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Budget Preferences (First & Prominent) */}
          <Card id="budget" className="p-6 scroll-mt-24">
            <CardHeader
              title="Budget Preferences"
              subtitle="Powers Dashboard monthly budget tracking and AI Budget Coach recommendations"
            />

            {budgetStatus && (
              <Alert
                variant={budgetStatus.type}
                message={budgetStatus.text}
                onDismiss={() => setBudgetStatus(null)}
                className="mb-4"
              />
            )}

            <form onSubmit={handleBudgetSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="budget_goal"
                    className="block mb-1.5 text-xs font-medium text-slate-700"
                  >
                    Monthly budget goal (USD)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-600">
                      $
                    </span>
                    <input
                      ref={budgetInputRef}
                      id="budget_goal"
                      name="budget_goal"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="2000.00"
                      value={budgetForm.budget_goal}
                      onChange={(e) => {
                        setBudgetForm((prev) => ({
                          ...prev,
                          budget_goal: e.target.value,
                        }));
                        if (budgetStatus) setBudgetStatus(null);
                      }}
                      disabled={budgetSaving}
                      className="w-full pl-8 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500 transition-all tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="income_type"
                    className="block mb-1.5 text-xs font-medium text-slate-700"
                  >
                    Primary income source
                  </label>
                  <select
                    id="income_type"
                    name="income_type"
                    value={budgetForm.income_type}
                    onChange={(e) => {
                      setBudgetForm((prev) => ({
                        ...prev,
                        income_type: e.target.value,
                      }));
                      if (budgetStatus) setBudgetStatus(null);
                    }}
                    disabled={budgetSaving}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500 transition-all"
                  >
                    <option value="">Select income type</option>
                    {INCOME_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={budgetSaving}
                  className={buttonClass('primary', 'md')}
                >
                  {budgetSaving ? 'Saving...' : 'Save budget preferences'}
                </button>
              </div>
            </form>
          </Card>

          {/* 2. Personal Information */}
          <Card className="p-6">
            <CardHeader
              title="Personal Information"
              subtitle="Your name and contact details"
            />

            {personalStatus && (
              <Alert
                variant={personalStatus.type}
                message={personalStatus.text}
                onDismiss={() => setPersonalStatus(null)}
                className="mb-4"
              />
            )}

            <form onSubmit={handlePersonalSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <InputField
                  name="name"
                  type="text"
                  label="Full name *"
                  placeholder="Enter your full name"
                  value={personalForm.name}
                  onChange={(e) => {
                    setPersonalForm((prev) => ({ ...prev, name: e.target.value }));
                    if (personalStatus) setPersonalStatus(null);
                  }}
                  required
                  disabled={personalSaving}
                />

                <InputField
                  name="email"
                  type="email"
                  label="Email address *"
                  placeholder="you@example.com"
                  value={personalForm.email}
                  onChange={(e) => {
                    setPersonalForm((prev) => ({ ...prev, email: e.target.value }));
                    if (personalStatus) setPersonalStatus(null);
                  }}
                  required
                  disabled={personalSaving}
                />

                <InputField
                  name="phone_number"
                  type="tel"
                  label="Phone number"
                  placeholder="Optional phone number"
                  value={personalForm.phone_number}
                  onChange={(e) => {
                    setPersonalForm((prev) => ({
                      ...prev,
                      phone_number: e.target.value,
                    }));
                    if (personalStatus) setPersonalStatus(null);
                  }}
                  disabled={personalSaving}
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={personalSaving}
                  className={buttonClass('secondary', 'md')}
                >
                  {personalSaving ? 'Saving...' : 'Save personal info'}
                </button>
              </div>
            </form>
          </Card>

          {/* 3. Security */}
          <Card className="p-6">
            <CardHeader
              title="Security"
              subtitle="Update your account password"
            />

            {passwordStatus && (
              <Alert
                variant={passwordStatus.type}
                message={passwordStatus.text}
                onDismiss={() => setPasswordStatus(null)}
                className="mb-4"
              />
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="max-w-md space-y-4">
                <InputField
                  name="current_password"
                  type="password"
                  autoComplete="current-password"
                  label="Current password"
                  placeholder="Enter current password"
                  value={passwordForm.current_password}
                  onChange={(e) => {
                    setPasswordForm((prev) => ({
                      ...prev,
                      current_password: e.target.value,
                    }));
                    if (passwordStatus) setPasswordStatus(null);
                  }}
                  required
                  disabled={passwordSaving}
                />

                <div>
                  <InputField
                    name="new_password"
                    type="password"
                    autoComplete="new-password"
                    label="New password"
                    placeholder="Create new password"
                    value={passwordForm.new_password}
                    onChange={(e) => {
                      setPasswordForm((prev) => ({
                        ...prev,
                        new_password: e.target.value,
                      }));
                      if (passwordStatus) setPasswordStatus(null);
                    }}
                    required
                    disabled={passwordSaving}
                  />

                  <ul className="mt-2.5 grid grid-cols-2 gap-1.5">
                    {PASSWORD_RULES.map((rule) => {
                      const passed = rule.test(passwordForm.new_password);
                      return (
                        <li
                          key={rule.label}
                          className={`flex items-center gap-1.5 text-xs ${
                            passed ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[10px] border ${
                              passed
                                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-700'
                                : 'border-slate-300 text-slate-500'
                            }`}
                          >
                            {passed ? '✓' : '•'}
                          </span>
                          <span>{rule.label}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <InputField
                  name="confirm_password"
                  type="password"
                  autoComplete="new-password"
                  label="Confirm new password"
                  placeholder="Re-enter new password"
                  value={passwordForm.confirm_password}
                  onChange={(e) => {
                    setPasswordForm((prev) => ({
                      ...prev,
                      confirm_password: e.target.value,
                    }));
                    if (passwordStatus) setPasswordStatus(null);
                  }}
                  error={
                    passwordsEntered && !passwordsMatch
                      ? 'Passwords do not match'
                      : undefined
                  }
                  hint={passwordsMatch ? '✓ Passwords match' : undefined}
                  required
                  disabled={passwordSaving}
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={passwordSaving}
                  className={buttonClass('secondary', 'md')}
                >
                  {passwordSaving ? 'Updating...' : 'Update password'}
                </button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default UserProfile;
