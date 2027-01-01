import { config } from "@remotion/eslint-config-flat";

// The admin panel is its own package with its own tooling.
export default [{ ignores: ["panel/**"] }, ...config];
