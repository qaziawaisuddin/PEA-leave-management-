/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        pea: {
          900: '#0B3D2E',
          700: '#146B43',
          500: '#1E8F5E',
          mist: '#F4F8F6',
          ink: '#16241D',
          gold: '#C9A227',
          amber: '#B8860B',
          red: '#C0392B',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
