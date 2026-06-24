
import { motion } from 'framer-motion';

interface ToggleButtonGroupProps {
  label: string;
  value: string;
  options: {
    label: string;
    value: string;
    activeClassName: string; // e.g. 'bg-teal-600 text-white' or 'bg-red-500 text-white'
  }[];
  onChange: (value: string) => void;
}

export default function ToggleButtonGroup({ label, value, options, onChange }: ToggleButtonGroupProps) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-2">
        {label}
      </label>
      <div className="flex gap-2">
        {options.map((option) => {
          const isActive = value === option.value;
          return (
            <motion.button
              key={option.value}
              type="button"
              aria-pressed={isActive}
              whileTap={{ scale: 0.97 }}
              onClick={() => onChange(option.value)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                isActive
                  ? `${option.activeClassName} shadow-md scale-[1.02]`
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {option.label}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
