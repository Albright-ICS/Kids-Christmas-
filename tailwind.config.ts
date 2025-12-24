import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./lib/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        pine: {
          50: "#f0f8f4",
          100: "#dcefe5",
          300: "#99cdb8",
          500: "#4f9b7f",
          700: "#2c6b54"
        }
      }
    }
  },
  plugins: [],
};

export default config;
