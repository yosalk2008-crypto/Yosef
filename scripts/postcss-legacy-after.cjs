/**
 * Fallbacks for old Safari (iPad mini 2 = iOS 12.5.8 / Safari 12, wish of the user on 11.12.2026).
 * Tailwind v4 writes CSS for Safari 16.4+. postcss-preset-env handles cascade layers, media range syntax,
 * oklch and :is(); these two small plugins do the rest:
 *
 * legacyBefore (runs before preset-env)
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

/** Wraps a clone of the rule (with the given declarations) into @supports not (…), after the rule. */
function supportsNot(rule, condition, decls, postcss) {
  const at = postcss.atRule({ name: "supports", params: `not (${condition})` });
  const r = postcss.rule({ selector: rule.selector });
  for (const [prop, value] of decls) r.append(postcss.decl({ prop, value }));
  at.append(r);
  // keep the same media wrapper by inserting right after the rule
  rule.after(at);
}

const legacyAfter = () => {
  return {
    postcssPlugin: "kt-legacy-after",
    Once(root, { postcss }) {
      const flexGap = [];
      root.walkRules((rule) => {
        if (rule.parent?.type === "atrule" && /^(keyframes|-webkit-keyframes)$/.test(rule.parent.name)) return;
        let tr = null;
        let sc = null;
        let ro = null;
        let ar = null;
        rule.walkDecls((d) => {
          const v = d.value;
          // viewport units of the new kind: plain vh first
          if (/\d(dvh|svh|lvh)\b/.test(v) && !d.prev()?.toString().startsWith(d.prop + ":")) {
            d.cloneBefore({ value: v.replace(/(\d)(dvh|svh|lvh)\b/g, "$1vh") });
          }
          if (d.prop === "inset") {
            const p = splitTop(v);
            const [t, r = t, b = t, l = r] = p;
            d.cloneBefore({ prop: "top", value: t });
            d.cloneBefore({ prop: "right", value: r });
            d.cloneBefore({ prop: "bottom", value: b });
            d.cloneBefore({ prop: "left", value: l });
          } else if (d.prop === "inset-inline") {
            const [a, b = a] = splitTop(v);
            d.cloneBefore({ prop: "left", value: a });
            d.cloneBefore({ prop: "right", value: b });
          } else if (d.prop === "inset-block") {
            const [a, b = a] = splitTop(v);
            d.cloneBefore({ prop: "top", value: a });
            d.cloneBefore({ prop: "bottom", value: b });
          } else if (d.prop === "translate" && v !== "none") tr = v;
          else if (d.prop === "scale" && v !== "none") sc = v;
          else if (d.prop === "rotate" && v !== "none") ro = v;
          else if (d.prop === "aspect-ratio" && v !== "auto") ar = v;
          else if ((d.prop === "gap" || d.prop === "column-gap" || d.prop === "row-gap") && /^\.[^\s>+~,:]+$/.test(rule.selector)) {
            flexGap.push({ rule, prop: d.prop, value: v });
          }
        });
        if (tr || sc || ro) {
          const parts = [];
          if (tr) {
            const [x, y = "0"] = splitTop(tr);
            parts.push(`translate(${x}, ${y})`);
          }
          if (ro) parts.push(`rotate(${ro})`);
          if (sc) {
            const [x, y = x] = splitTop(sc);
            parts.push(`scale(${x}, ${y})`);
          }
          supportsNot(rule, "translate: 0", [["-webkit-transform", parts.join(" ")], ["transform", parts.join(" ")]], postcss);
        }
        if (ar && !rule.selector.includes("::")) {
          const m = ar.match(/^\s*([\d.]+)\s*(?:\/\s*([\d.]+))?\s*$/);
          if (m) {
            const ratio = Number(m[1]) / Number(m[2] || 1);
            if (ratio > 0) {
              const pct = `${(100 / ratio).toFixed(4)}%`;
              const at = postcss.atRule({ name: "supports", params: "not (aspect-ratio: 1)" });
              const sels = rule.selector.split(",").map((s) => s.trim());
              at.append(postcss.rule({ selector: sels.map((s) => `${s}::before`).join(", ") }).append(
                postcss.decl({ prop: "content", value: '""' }),
                postcss.decl({ prop: "float", value: "left" }),
                postcss.decl({ prop: "padding-top", value: pct }),
              ));
              at.append(postcss.rule({ selector: sels.map((s) => `${s}::after`).join(", ") }).append(
                postcss.decl({ prop: "content", value: '""' }),
                postcss.decl({ prop: "display", value: "block" }),
                postcss.decl({ prop: "clear", value: "both" }),
              ));
              rule.after(at);
            }
          }
        }
      });

      // flex gap: margins between children when the browser cannot do gap on flex boxes
      for (const { rule, prop, value } of flexGap) {
        const s = rule.selector;
        const [rowGap, colGap = rowGap] = splitTop(value);
        const add = [];
        const row = `html.no-flexgap .flex:not(.flex-col):not(.grid)${s} > * + *, html.no-flexgap .inline-flex:not(.flex-col)${s} > * + *`;
        const col = `html.no-flexgap .flex.flex-col${s} > * + *`;
        if (prop === "gap" || prop === "column-gap") add.push([row, [["margin-left", prop === "gap" ? colGap : value]]]);
        if (prop === "gap" || prop === "row-gap") add.push([col, [["margin-left", "0"], ["margin-top", prop === "gap" ? rowGap : value]]]);
        let after = rule;
        for (const [selector, decls] of add) {
          const r = postcss.rule({ selector });
          for (const [p, v] of decls) r.append(postcss.decl({ prop: p, value: v }));
          after.after(r);
          after = r;
        }
      }
    },
  };
};
legacyAfter.postcss = true;
module.exports = legacyAfter;
