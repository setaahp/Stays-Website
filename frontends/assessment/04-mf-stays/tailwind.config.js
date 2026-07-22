/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  corePlugins: {
    // Avoid fighting existing global styles except utilities we use in Hero
  },
  theme: {
    extend: {
      colors: {
        sabat: {
          cream: '#F8F7F2',
          olive: '#5B6343',
          'olive-deep': '#4d5538',
          ink: '#2f2f2b',
          mute: '#7d7d75',
          line: '#eceae3',
          soft: '#ebe8df',
        },
      },
      fontFamily: {
        sabat: ['Vazirmatn', 'Tahoma', 'sans-serif'],
      },
      boxShadow: {
        search: '0 18px 50px rgba(47, 47, 47, 0.08)',
      },
      maxWidth: {
        hero: '1120px',
      },
    },
  },
  plugins: [],
};
