import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "node_modules", "coverage"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // Couches : providers n'importe aucun autre module applicatif.
    files: ["src/providers/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: ["**/review/*", "**/web/*", "**/github/*", "**/notify/*", "**/db/*"] },
      ],
    },
  },
);
