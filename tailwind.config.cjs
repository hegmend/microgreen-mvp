/** Конфігурація Tailwind CSS для Microgreen MVP (самостійна робота).
 *  Дизайн-токени перенесено з лабораторних робіт; додано темну палітру (night-*).
 *  darkMode: "class" — тема вмикається класом .dark на <html> (assets/js/common.js),
 *  а стилі темної теми пишуться утилітами dark:...
 *
 *  Збірка: npm run build:css (файл .cjs, бо package.json має "type": "module")
 */
module.exports = {
  darkMode: "class",
  content: ["./*.html", "./assets/js/**/*.js"],

  theme: {
    extend: {
      colors: {
        primary: "#347f00",
        "primary-hover": "#2d7500",
        accent: "#38b000",
        dark: "#1e3a2b",
        darkest: "#0c1f14",
        focus: "#528b3d",
        ink: "#1c3026",
        "ink-strong": "#10271c",
        "ink-muted": "#5c6a61",
        "ink-secondary": "#526157",
        "ink-on-dark-muted": "rgb(255 255 255 / 76%)",
        "surface-tint": "#edf4ed",
        "surface-control": "#f8faf8",
        "surface-soft": "#f5f8f3",
        "line-control": "#cbd5cd",
        line: "#dce4dd",
        "line-strong": "#bcc8bf",
        "accent-strong": "#27543a",
        // Темна тема: фон, поверхні, лінії, приглушений текст, акцент
        night: "#0a1710",
        "night-surface": "#112419",
        "night-raised": "#173022",
        "night-line": "#2a4636",
        "night-muted": "#b3c2b8",
        "night-accent": "#7fd65a",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        heading: ["Manrope", "sans-serif"],
      },
      borderRadius: {
        btn: "7px",
        card: "12px",
      },
      maxWidth: {
        site: "1310px",
      },
      boxShadow: {
        card: "0 3px 14px rgb(19 48 31 / 7%)",
        header: "0 1px 8px rgba(0, 0, 0, 0.07)",
      },
    },
  },
};
