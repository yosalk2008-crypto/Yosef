/**
 * Fallbacks for old Safari (iPad mini 2 = iOS 12.5.8 / Safari 12, wish of the user on 11.12.2026).
 * Tailwind v4 writes CSS for Safari 16.4+. postcss-preset-env handles cascade layers, media range syntax,
 * oklch and :is(); these two small plugins do the rest:
 *
 * legacyBefore (runs before preset-env)
 *   - @layer blocks are unwrapped in place (source order keeps the priority)
 *   - :where(…) becomes :is(…) so preset-env can expand it (Safari 12 knows neither)
 *
 * legacyAfter (runs after preset-env)
 *   - inset / inset-x / inset-y → top, right, bottom, left (Safari 14.1)
 *   - translate / scale / rotate → transform, only inside @supports not (translate: 0) (Safari 14.1)
 *   - dvh / svh / lvh → a vh value first (Safari 15.4)
 *   - aspect-ratio → padding box, only inside @supports not (aspect-ratio: 1) (Safari 15)
 *   - flex gap → margins on html.no-flexgap (class set by a feature test in RootShell; Safari 14.1)
 */

const splitTop = (value) => {
  // split a value at top-level spaces (not inside parentheses)
  const out = [];
  let depth = 0;
  let cur = "";
  for (const ch of value.trim()) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === " " && depth === 0) {
      if (cur) out.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
};

const legacyBefore = () => ({
  postcssPlugin: "kt-legacy-before",
  // @layer (Safari 15.4): unwrap in place. Tailwind writes theme, base, components, utilities in this order
  // and our own CSS after it, so plain source order gives the same result (like Tailwind v3) – and other
  // stylesheets (kosher.css …) keep beating the base styles, which a specificity polyfill would break.
  AtRule: {
    layer(at) {
      if (at.nodes && at.nodes.length) at.replaceWith(at.nodes);
      else at.remove();
    },
  },
  Rule(rule) {
    if (rule.selector.includes(":where(")) rule.selector = rule.selector.replace(/:where\(/g, ":is(");
  },
});
legacyBefore.postcss = true;

module.exports = legacyBefore;
