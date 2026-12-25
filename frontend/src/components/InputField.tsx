import { Mail, LockKeyhole, UserRound, Eye, EyeOff } from 'lucide-react';
import React, { InputHTMLAttributes } from 'react';

interface InputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  type: string;
  placeholder?: string;
  label?: string;
  name: string;
  error?: string;
  hint?: string;
  containerClassName?: string;
}

const InputField: React.FC<InputFieldProps> = ({
  type,
  placeholder,
  label,
  name,
  error,
  hint,
  className = '',
  containerClassName = '',
  ...rest
}) => {
  const [visible, setVisible] = React.useState(false);
  const Icon = type === 'password' ? LockKeyhole : type === 'email' ? Mail : name === 'name' ? UserRound : null;
  return (
    <div className={`w-full ${containerClassName}`}>
      {label && (
        <label htmlFor={name} className="block mb-1.5 text-xs font-medium text-slate-700">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {Icon && <Icon aria-hidden size={18} className="absolute left-4 text-slate-500 pointer-events-none" />}
        <input
          className={`w-full ${Icon ? 'pl-11 pr-11' : 'px-3.5'} py-2.5 bg-white border ${
            error
              ? 'border-rose-500/70 focus:ring-rose-500/50'
              : 'border-slate-200 focus:ring-indigo-500/60 focus:border-indigo-500'
          } rounded-xl text-sm text-slate-900 placeholder-slate-500 focus:outline-none focus:ring-2 transition-all disabled:opacity-50 ${className}`}
          type={visible ? 'text' : type}
          name={name}
          id={name}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          {...rest}
        />
        {type === 'password' && (
          <button type="button" aria-label={visible ? 'Hide password' : 'Show password'}
            onClick={() => setVisible(!visible)} className="absolute right-1 p-3 text-slate-500 hover:text-indigo-700">
            {visible ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        )}
      </div>
      {error ? (
        <p className="mt-1 text-xs text-rose-700">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
};

export default InputField;
