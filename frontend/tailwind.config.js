/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        petrol: {
          DEFAULT: "#142B35",
          secondary: "#203D47",
        },
        accent: {
          DEFAULT: "#E77C45",
          hover: "#D66B34",
        },
        warm: "#F4F1EB",
        slateblue: "#A9BEC0",
        surface: "#19252C",
        line: "#36505A",
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', '"Inter"', "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};
