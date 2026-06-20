// ===================== INPUT =====================

function Input({
  label,
  name,
  type = "text",
  value,
  onChange,
  placeholder,
  required,
  error,
  disabled,
  maxLength,
  className = "",
}) {
  const controlBase = `focus-ring w-full px-3 py-2.5 text-sm rounded-xl border transition-all duration-200 placeholder:text-slate-400 ${error ? "border-red-300 bg-red-50/70 text-red-900" : "border-[var(--border)] bg-white text-slate-800 hover:border-[var(--border-strong)]"} disabled:bg-slate-100 disabled:text-slate-500`;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={name} className="text-sm font-semibold text-slate-700">
          {label}
          {required && <span className="text-red-500 mr-1">*</span>}
        </label>
      )}
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        maxLength={maxLength}
        onChange={function (e) {
          onChange && onChange(e.target.value);
        }}
        className={controlBase}
        aria-describedby={error ? `${name}-error` : undefined}
        aria-required={required}
      />
      {error && (
        <p
          id={`${name}-error`}
          className="text-xs text-red-600 inline-flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-sm">error</span>
          {error}
        </p>
      )}
    </div>
  );
}

// ===================== TEXTAREA =====================

function Textarea({
  label,
  name,
  value,
  onChange,
  placeholder,
  required,
  error,
  disabled,
  maxLength,
  rows = 3,
  className = "",
}) {
  const controlBase = `focus-ring w-full px-3 py-2.5 text-sm rounded-xl border transition-all duration-200 placeholder:text-slate-400 resize-none ${error ? "border-red-300 bg-red-50/70 text-red-900" : "border-[var(--border)] bg-white text-slate-800 hover:border-[var(--border-strong)]"} disabled:bg-slate-100`;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={name} className="text-sm font-semibold text-slate-700">
          {label}
          {required && <span className="text-red-500 mr-1">*</span>}
        </label>
      )}
      <textarea
        id={name}
        name={name}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        maxLength={maxLength}
        rows={rows}
        onChange={function (e) {
          onChange && onChange(e.target.value);
        }}
        className={controlBase}
        aria-required={required}
      />
      {maxLength && value && (
        <p className="text-xs text-slate-400 text-left">
          {`${value.length}/${maxLength}`}
        </p>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

// ===================== SELECT =====================

function Select({
  label,
  name,
  value,
  onChange,
  options = [],
  required,
  error,
  placeholder,
  className = "",
}) {
  const controlBase = `focus-ring w-full px-3 py-2.5 text-sm rounded-xl border transition-all duration-200 ${error ? "border-red-300 bg-red-50/70 text-red-900" : "border-[var(--border)] bg-white text-slate-800 hover:border-[var(--border-strong)]"}`;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={name} className="text-sm font-semibold text-slate-700">
          {label}
          {required && <span className="text-red-500 mr-1">*</span>}
        </label>
      )}
      <select
        id={name}
        value={value}
        onChange={function (e) {
          onChange && onChange(e.target.value);
        }}
        className={controlBase}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map(function (opt) {
          return (
            <option key={opt.value || opt} value={opt.value || opt}>
              {opt.label || opt}
            </option>
          );
        })}
      </select>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

function DateInput(props) {
  return <PersianDatePicker {...props} />;
}
