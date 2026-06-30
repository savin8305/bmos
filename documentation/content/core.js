/* ============================================================
   Documentation content — core registry.
   Each NN-*.js file pushes one group onto window.DOCS.groups.
   ============================================================ */
window.DOCS = {
  brandTagline: "Business Memory OS",
  groups: [],
};
window.GROUP = function (g) { window.DOCS.groups.push(g); };
