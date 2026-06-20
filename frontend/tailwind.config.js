/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["'Baloo 2'", "system-ui", "sans-serif"],
        body: ["'Noto Sans'", "system-ui", "sans-serif"],
      },
      colors: {
        saffron: {
          50: "#fff8f0",
          100: "#ffecd6",
          400: "#ff9d33",
          500: "#f57c00",
          600: "#e65100",
        },
        chalk: "#f5f0e8",
        board: "#1a2e1a",
        "board-light": "#243524",
        ink: "#0d1f0d",
      },
      animation: {
        "pulse-soft": "pulse 2s ease-in-out infinite",
        "fade-in": "fadeIn 0.4s ease-out",
        "slide-up": "slideUp 0.3s ease-out",
      },
      keyframes: {
        fadeIn: { "0%": { opacity: 0 }, "100%": { opacity: 1 } },
        slideUp: { "0%": { opacity: 0, transform: "translateY(12px)" }, "100%": { opacity: 1, transform: "translateY(0)" } },
      },
    },
  },
  plugins: [],
};
