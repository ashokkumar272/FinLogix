import { ArrowRight } from 'lucide-react';
import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import InputField from '../components/InputField';
import { Alert, buttonClass } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';

const Login: React.FC = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const destination =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ||
    '/dashboard';

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email.trim() || !formData.password) {
      setError('Please enter both your email and password.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await login(formData.email.trim(), formData.password);
      navigate(destination, { replace: true });
    } catch (err: any) {
      console.error('Login error:', err);
      setError(
        err.response?.data?.error ||
          err.message ||
          'Invalid email or password. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your FinLogix account to continue."
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="font-semibold text-indigo-700 hover:text-indigo-700"
          >
            Create account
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

        <InputField
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          label="Password"
          value={formData.password}
          onChange={handleChange}
          required
          disabled={isSubmitting}
        />

        <div className="pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className={buttonClass('primary', 'lg', 'w-full')}
          >
            {isSubmitting ? (
              <>
                <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                Signing in...
              </>
            ) : (
              <>Sign in <ArrowRight size={18} /></>
            )}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
};

export default Login;
