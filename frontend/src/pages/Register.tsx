import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import InputField from '../components/InputField';
import { Alert, buttonClass } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { PASSWORD_RULES, firstFailedPasswordRule } from '../utils/format';

const Register: React.FC = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
    if (error) setError(null);
  };

  const passwordsEntered = Boolean(formData.password && formData.confirmPassword);
  const passwordsMatch =
    passwordsEntered && formData.password === formData.confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.name.trim()) {
      setError('Please enter your full name.');
      return;
    }

    const failedRule = firstFailedPasswordRule(formData.password);
    if (failedRule) {
      setError(failedRule);
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (!agreed) {
      setError('Please confirm the terms acknowledgement to create an account.');
      return;
    }

    setIsSubmitting(true);
    try {
      await register(formData.name.trim(), formData.email.trim(), formData.password);
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      console.error('Registration error:', err);
      setError(
        err.response?.data?.error ||
          err.message ||
          'Registration failed. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start tracking your income, spending, and monthly budget"
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-indigo-700 hover:text-indigo-700"
          >
            Sign in
          </Link>
        </>
      }
    >
      {error && (
        <Alert
          variant="error"
          message={error}
          onDismiss={() => setError(null)}
          className="mb-5"
        />
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <InputField
          name="name"
          type="text"
          autoComplete="name"
          placeholder="Alex Morgan"
          label="Full name"
          value={formData.name}
          onChange={handleChange}
          required
          disabled={isSubmitting}
        />

        <InputField
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          label="Email address"
          value={formData.email}
          onChange={handleChange}
          required
          disabled={isSubmitting}
        />

        <div>
          <InputField
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="Create a strong password"
            label="Password"
            value={formData.password}
            onChange={handleChange}
            required
            disabled={isSubmitting}
          />

          {/* Live password requirements checklist */}
          <ul className="mt-2.5 grid grid-cols-2 gap-1.5">
            {PASSWORD_RULES.map((rule) => {
              const passed = rule.test(formData.password);
              return (
                <li
                  key={rule.label}
                  className={`flex items-center gap-1.5 text-xs ${
                    passed
                      ? 'text-emerald-700'
                      : formData.password.length > 0
                      ? 'text-slate-600'
                      : 'text-slate-500'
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
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          label="Confirm password"
          value={formData.confirmPassword}
          onChange={handleChange}
          error={
            passwordsEntered && !passwordsMatch ? 'Passwords do not match' : undefined
          }
          hint={passwordsMatch ? '✓ Passwords match' : undefined}
          required
          disabled={isSubmitting}
        />

        <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            disabled={isSubmitting}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 bg-white text-indigo-600 focus:ring-indigo-500/60"
          />
          <span className="text-xs text-slate-600 leading-relaxed">
            I understand that FinLogix stores my financial records and preferences for
            personal budgeting and insights.
          </span>
        </label>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className={buttonClass('primary', 'lg', 'w-full')}
          >
            {isSubmitting ? (
              <>
                <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                Creating account...
              </>
            ) : (
              'Create account'
            )}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
};

export default Register;
