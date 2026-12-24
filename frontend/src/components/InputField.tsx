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
  return (
    <div className={`w-full ${containerClassName}`}>
      {label && (
        <label htmlFor={name} className="block mb-1.5 text-xs font-medium text-gray-300">
          {label}
        </label>
      )}
      <input
        className={`w-full px-3.5 py-2.5 bg-gray-950/80 border ${
          error
            ? 'border-rose-500/70 focus:ring-rose-500/50'
            : 'border-gray-800 focus:ring-indigo-500/60 focus:border-indigo-500'
        } rounded-xl text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 transition-all disabled:opacity-50 ${className}`}
        type={type}
        name={name}
        id={name}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        {...rest}
      />
      {error ? (
        <p className="mt-1 text-xs text-rose-400">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-gray-500">{hint}</p>
      ) : null}
    </div>
  );
};

export default InputField;
