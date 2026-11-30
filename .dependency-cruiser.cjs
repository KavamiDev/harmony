// Règles d'architecture, vérifiées par `pnpm arch`, le hook stop-gate et la CI.
// Une règle qui casse veut presque toujours dire que le code est au mauvais endroit, pas que la règle a tort.
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment:
        "Un cycle d'imports rend l'ordre de chargement fragile et le code impossible à découper.",
      from: {},
      to: { circular: true },
    },
    {
      name: "domain-is-pure",
      severity: "error",
      comment:
        "packages/domain contient des règles pures : aucune dépendance npm, aucun module Node, aucune app.",
      from: { path: "^packages/domain/src", pathNot: "\\.test\\.ts$" },
      to: { dependencyTypesNot: ["local", "type-only"] },
    },
    {
      name: "domain-knows-no-app",
      severity: "error",
      from: { path: "^packages/domain" },
      to: { path: "^apps/" },
    },
    {
      name: "apps-are-separate",
      severity: "error",
      comment: "Le web parle à l'API en HTTP, jamais en important son code (et inversement).",
      from: { path: "^apps/([^/]+)/" },
      to: { path: "^apps/([^/]+)/", pathNot: "^apps/$1/" },
    },
    {
      name: "domain-through-its-entry",
      severity: "error",
      comment: "Importe `@harmony/domain`, pas un fichier interne de packages/domain/src.",
      from: { path: "^apps/" },
      to: { path: "^packages/domain/src/" },
    },
    {
      name: "controller-no-prisma",
      severity: "error",
      comment:
        "Un contrôleur traduit HTTP et appelle un service. L'accès aux données est dans le service.",
      // Seule exception : /health, qui ne fait que vérifier que la base répond.
      from: { path: "^apps/api/src/.+\\.controller\\.ts$", pathNot: "^apps/api/src/health/" },
      to: { path: "^apps/api/src/(prisma/|generated/)" },
    },
    {
      name: "web-no-raw-fetch-module",
      severity: "error",
      comment: "Le web ne dépend pas d'un client HTTP tiers : tout passe par src/lib/api.ts.",
      from: { path: "^apps/web/src" },
      to: { path: "node_modules/(axios|ky|got|node-fetch|superagent)/" },
    },
    {
      name: "no-test-in-prod",
      severity: "error",
      comment: "Le code de production n'importe jamais un test ni le harness.",
      from: { pathNot: "(\\.test\\.tsx?$|/test/)" },
      to: { path: "(\\.test\\.tsx?$|/test/)" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(dist|\\.next|generated|node_modules)/" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.depcruise.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
      extensions: [".ts", ".tsx", ".mts", ".js", ".mjs", ".cjs", ".json"],
    },
  },
};
