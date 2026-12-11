// Tailwind v4 writes CSS for Safari 16.4+; the rest makes it work back to iOS 12 (iPad mini 2, wish of the
// user on 11.12.2026) – see scripts/postcss-legacy-before.cjs / -after.cjs. Browsers: "browserslist" in package.json.
export default {
  plugins: {
    "@tailwindcss/postcss": {},
    "./scripts/postcss-legacy-before.cjs": {},
    "postcss-preset-env": {
      stage: 2,
      features: {
        "cascade-layers": false, // unwrapped in postcss-legacy-before.cjs
        "media-query-ranges": true,
        "is-pseudo-class": { onComplexSelector: "warning", onPolyfillUnsupported: "silent" },
        "oklab-function": { preserve: true },
        "color-functional-notation": { preserve: true },
        "color-mix": { preserve: true },
        "custom-properties": false,
        "nesting-rules": true,
        clamp: { preserve: true },
      },
      autoprefixer: { flexbox: "no-2009", grid: false },
    },
    "./scripts/postcss-legacy-after.cjs": {},
  },
};
