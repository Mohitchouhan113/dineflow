/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // App canvas
        background: '#F7F8FA',
        // Surfaces
        surface: '#FFFFFF',
        'surface-elevated': '#FFFFFF',
        'surface-higher': '#FFFFFF',
        'surface-muted': '#F9FAFB',
        'surface-subtle': '#F3F4F6',

        // Brand
        primary: '#5B4CE6',
        'primary-hover': '#4A3BD4',
        'primary-soft': '#F0EEFF',
        secondary: '#111827',

        // Semantic status
        success: '#059669',
        'success-soft': '#ECFDF5',
        warning: '#D97706',
        'warning-soft': '#FFFBEB',
        danger: '#DC2626',
        'danger-soft': '#FEF2F2',
        info: '#2563EB',
        'info-soft': '#EFF6FF',

        text: {
          primary: '#111827',
          body: '#374151',
          secondary: '#6B7280',
          muted: '#9CA3AF',
        },

        border: '#E8ECF4',
        'border-strong': '#DDE3EE',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 10px rgba(17, 24, 39, 0.04)',
        'card-hover': '0 8px 24px rgba(17, 24, 39, 0.07)',
        popover: '0 12px 32px rgba(17, 24, 39, 0.12)',
        'primary-soft': '0 6px 16px rgba(91, 76, 230, 0.22)',
      },
      borderRadius: {
        card: '12px',
        '2xl': '14px',
      },
      keyframes: {
        'bounce-subtle': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-2px)' },
        },
        'fade-up': {
          from: { opacity: 0, transform: 'translateY(8px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
      },
      animation: {
        'bounce-subtle': 'bounce-subtle 2s ease-in-out infinite',
        'fade-up': 'fade-up 0.35s ease-out both',
      },
    },
  },
  plugins: [],
}
