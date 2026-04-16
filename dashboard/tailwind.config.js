/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#081018',
        panel: '#0f1b2b',
        line: '#1f3447',
        cyan: '#3dd9eb',
        amber: '#ffb84d',
        coral: '#ff6b6b',
        mint: '#4cd7a2',
        text: '#d6e4f0',
        muted: '#8ea5b8'
      },
      fontFamily: {
        sans: ['Space Grotesk', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      boxShadow: {
        panel: '0 18px 60px rgba(0, 0, 0, 0.35)',
        glow: '0 0 24px rgba(61, 217, 235, 0.18)'
      },
      backgroundImage: {
        grid: 'radial-gradient(circle at top, rgba(61, 217, 235, 0.12), transparent 32%), linear-gradient(rgba(143, 167, 184, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(143, 167, 184, 0.08) 1px, transparent 1px)'
      },
      backgroundSize: {
        grid: 'auto, 28px 28px, 28px 28px'
      }
    }
  },
  plugins: []
}

