import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: ["vendor/**", "models/**", "piper-browser-ref/**"],
  },
  {
    files: ["game.js", "modules/**/*.js", "speech.js", "piper-worker.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.browser,
    },
    rules: {
      ...js.configs.recommended.rules,
      "max-nested-callbacks": ["error", 2],
    },
  },
  {
    files: ["piper-worker.js"],
    languageOptions: {
      globals: {
        importScripts: "readonly",
        ort: "readonly",
        createPiperPhonemize: "readonly",
      },
    },
  },
  {
    files: ["service-worker.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "script",
      globals: globals.serviceworker,
    },
    rules: {
      ...js.configs.recommended.rules,
      "max-nested-callbacks": ["error", 2],
    },
  },
];
