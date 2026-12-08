import { defineConfig } from "eslint/config";
import functional from "eslint-plugin-functional";
import globals from "globals";
import js from "@eslint/js";
import { readdirSync } from "node:fs";
import stylistic from "@stylistic/eslint-plugin";
import tseslint from "typescript-eslint";
import unicorn from "eslint-plugin-unicorn";

const SIGNATURE_WITH_SEVERAL_PARAMETERS = ":matches(:function, TSDeclareFunction, TSEmptyBodyFunctionExpression, TSMethodSignature, TSFunctionType, TSCallSignatureDeclaration, TSConstructSignatureDeclaration)[params.length>1]";
const BOOLEAN_TYPED = "[typeAnnotation.typeAnnotation.type='TSBooleanKeyword']";
const BOOLEAN_DEFAULT = "[right.type='Literal'][right.raw=/^(true|false)$/]";
const BOOLEAN_FLAG_MESSAGE = "Boolean flag parameter: pass an options object ({ eager: true }) or split the function. A lone boolean that is the value being set (toggleDrawer(open)) is fine.";
const BOOLEAN_FLAG_PARAMETERS = [
  `${SIGNATURE_WITH_SEVERAL_PARAMETERS} > Identifier${BOOLEAN_TYPED}`,
  `${SIGNATURE_WITH_SEVERAL_PARAMETERS} > AssignmentPattern > Identifier.left${BOOLEAN_TYPED}`,
  `${SIGNATURE_WITH_SEVERAL_PARAMETERS} > TSParameterProperty > Identifier.parameter${BOOLEAN_TYPED}`,
  `${SIGNATURE_WITH_SEVERAL_PARAMETERS} > TSParameterProperty > AssignmentPattern > Identifier.left${BOOLEAN_TYPED}`,
  `${SIGNATURE_WITH_SEVERAL_PARAMETERS} > AssignmentPattern${BOOLEAN_DEFAULT} > Identifier.left:not(${BOOLEAN_TYPED})`,
  `${SIGNATURE_WITH_SEVERAL_PARAMETERS} > TSParameterProperty > AssignmentPattern${BOOLEAN_DEFAULT} > Identifier.left:not(${BOOLEAN_TYPED})`
].map(selector => ({ selector, message: BOOLEAN_FLAG_MESSAGE }));
const BEHAVIOR_MESSAGE = "Function members, Dependencies, and Props aren't marked readonly.";
const READONLY_BEHAVIOR = [
  "TSPropertySignature[readonly=true] > TSTypeAnnotation > TSFunctionType",
  "TSInterfaceDeclaration[id.name=/(Dependencies|Props)$/] > TSInterfaceBody > TSPropertySignature[readonly=true]",
  "TSTypeAliasDeclaration[id.name=/(Dependencies|Props)$/] > TSTypeLiteral > TSPropertySignature[readonly=true]",
  "TSTypeAliasDeclaration[id.name=/(Dependencies|Props)$/] > TSMappedType[readonly=true]"
].map(selector => ({ selector, message: BEHAVIOR_MESSAGE }));
const DOM_SEARCH_MESSAGE = "Don't search the DOM in core: keep a reference to the element, or ask the component that owns it.";
const DOM_SEARCHES = [
  "querySelector",
  "querySelectorAll",
  "closest",
  "getElementById",
  "getElementsByClassName",
  "getElementsByTagName",
  "getElementsByTagNameNS",
  "getElementsByName",
  "elementFromPoint",
  "elementsFromPoint"
].map(property => ({ property, message: DOM_SEARCH_MESSAGE }));
const TIME_MESSAGE = "Time and randomness go through the Scheduler and RandomSource ports, so tests control them.";
const TIME_GLOBALS = [
  "setTimeout",
  "clearTimeout",
  "setInterval",
  "clearInterval",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "devicePixelRatio"
].map(name => ({ name, message: TIME_MESSAGE }));
const TIME_PROPERTIES = [
  ...["setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame", "devicePixelRatio"]
    .map(property => ({ property, message: TIME_MESSAGE })),
  { object: "Date", property: "now", message: TIME_MESSAGE },
  { object: "performance", property: "now", message: TIME_MESSAGE },
  { object: "Math", property: "random", message: TIME_MESSAGE }
];
const CALLED_ONCE = {
  selector: "CallExpression[callee.property.name='toHaveBeenCalledTimes'][arguments.length=1][arguments.0.value=1]",
  message: "Use toHaveBeenCalledOnce() instead of toHaveBeenCalledTimes(1)."
};
const TEST_TIME_MESSAGE = "Control time with MemoryScheduler.advance(), not fake timers or real delays.";
const FAKE_TIMERS = {
  selector: "MemberExpression[object.name='vi'][property.name=/Timer|SystemTime/]",
  message: TEST_TIME_MESSAGE
};
const TEST_TIME_GLOBALS = ["setTimeout", "setInterval"].map(name => ({ name, message: TEST_TIME_MESSAGE }));
const RELATIVE_IMPORT = { regex: "^\\.{1,2}/", message: "Use the @/ alias for internal imports." };
const LAYER_IMPORTS = {
  "core/utils": [],
  "core/domain": ["core/utils"],
  "core/boundary": ["core/utils", "core/domain"],
  "core/ui": ["core/utils", "core/domain", "core/boundary"],
  "core/features/*": ["core/utils", "core/domain", "core/boundary", "core/ui"],
  "core/app": ["core"],
  "adapters": ["core/utils", "core/domain", "core/boundary"],
  "testing": ["core", "adapters/memory"],
  "targets": ["core", "adapters", "testing"]
};
const TEST_IMPORTS = ["adapters/memory", "testing"];
const TEST_FILES = ["**/*.test.{ts,tsx}", "**/testing/**/*.{ts,tsx}"];
const LAYERS = Object.entries(LAYER_IMPORTS).flatMap(([layer, imports]) => layer.endsWith("/*")
  ? readdirSync(new URL(`src/${layer.slice(0, -1)}`, import.meta.url), { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => [`${layer.slice(0, -1)}${entry.name}`, imports])
  : [[layer, imports]]);

function restrictImports(layer, imports) {
  const allowed = [layer, ...imports];

  return ["error", {
    patterns: [RELATIVE_IMPORT, {
      regex: `^@/(?!(?:${allowed.join("|")})/)`,
      message: `src/${layer} imports only from ${allowed.join(", ")} (LAYER_IMPORTS in eslint.config.mjs).`
    }]
  }];
}

const LAYER_BOUNDARIES = [
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [RELATIVE_IMPORT, { regex: "^@/", message: "This folder is not in LAYER_IMPORTS in eslint.config.mjs." }]
      }]
    }
  },
  ...LAYERS.flatMap(([layer, imports]) => [
    {
      files: [`src/${layer}/**/*.{ts,tsx}`],
      rules: { "no-restricted-imports": restrictImports(layer, imports) }
    },
    {
      files: TEST_FILES.map(testFiles => `src/${layer}/${testFiles}`),
      rules: { "no-restricted-imports": restrictImports(layer, [...imports, ...TEST_IMPORTS]) }
    }
  ])
];
const local = {
  rules: {
    "no-vitest-environment": {
      create: context => ({
        Program: () => context.sourceCode.getAllComments()
          .filter(comment => comment.value.includes("@vitest-environment"))
          .forEach(comment => context.report({ loc: comment.loc, message: "Don't override the test environment per file." }))
      })
    }
  }
};

export default defineConfig([
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "**/*.min.js",
      "**/*.js",
      "src/**/vite.config.mts",
      "src/targets/scratch/**"
    ]
  },
  {
    files: ["**/*.{mjs,cjs,ts,tsx}"],
    plugins: { js },
    extends: ["js/recommended"],
    languageOptions: {
      globals: globals.browser
    }
  },
  tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: {
        project: ["./tsconfig.json", "./src/targets/electron/tsconfig.json"],
        tsconfigRootDir: import.meta.dirname
      }
    }
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/**/*.test.{ts,tsx}", "src/**/testing/**"],
    plugins: { functional },
    rules: {
      "functional/no-let": ["error", { allowInFunctions: true }],
      "functional/type-declaration-immutability": ["error", {
        rules: [{
          identifiers: "^(?!I?Mutable)(?!.*(Dependencies|Props)$).+",
          immutability: "ReadonlyShallow",
          comparator: "AtLeast"
        }],
        ignoreInterfaces: false
      }]
    }
  },
  {
    plugins: { unicorn },
    rules: {
      "unicorn/numeric-separators-style": ["error", { onlyIfContainsSeparator: false, number: { minimumDigits: 4, groupLength: 3 } }],
      "unicorn/prefer-spread": "error"
    }
  },
  {
    plugins: { "@stylistic": stylistic },
    rules: {
      "@stylistic/member-delimiter-style": [
        "error",
        {
          multiline: {
            delimiter: "semi",
            requireLast: true
          },
          singleline: {
            delimiter: "semi",
            requireLast: false
          }
        }
      ],
      "accessor-pairs": "error",
      "array-bracket-newline": "error",
      "array-bracket-spacing": "error",
      "array-callback-return": "error",
      "@stylistic/arrow-parens": ["error", "as-needed"],
      "arrow-spacing": "error",
      "block-scoped-var": "error",
      "block-spacing": "error",
      "brace-style": "error",
      // "callback-return": "error",
      "comma-dangle": "error",
      "comma-spacing": "error",
      "comma-style": "error",
      "complexity": "error",
      "computed-property-spacing": "error",
      "consistent-return": "error",

      "consistent-this": "error",
      "constructor-super": "error",
      "curly":
        "off",
      "default-case": "error",
      "default-case-last": "error",
      "default-param-last": "error",
      "dot-notation": "error",
      "eol-last": "error",
      "eqeqeq": "error",
      "for-direction": "error",
      "func-call-spacing": "error",
      "func-name-matching": "error",
      "func-names": "error",
      "function-paren-newline": "error",
      "generator-star-spacing": "error",
      "getter-return": "error",
      "global-require": "error",
      "grouped-accessor-pairs": "error",
      "guard-for-in": "error",
      "handle-callback-err": "error",
      "id-blacklist": "error",
      "id-denylist": "error",
      "implicit-arrow-linebreak": "error",
      "jsx-quotes": "error",
      "key-spacing": "error",
      "keyword-spacing": "error",
      "lines-around-directive": "error",
      // "max-classes-per-file": ["error"],
      "max-depth": "error",
      "@stylistic/max-len": ["error", { code: 160, ignoreUrls: true, ignorePattern: "^import\\s.+\\sfrom\\s.+;$" }],
      "max-nested-callbacks": "error",
      "max-statements-per-line": "error",
      "multiline-ternary": [
        "error",
        "never"
      ],
      "new-cap": "error",
      "new-parens": "error",
      "no-array-constructor": "error",
      "no-async-promise-executor": "error",
      "no-buffer-constructor": "error",
      "no-caller": "error",
      "no-case-declarations": "error",
      "no-catch-shadow": "error",
      "no-class-assign": "error",
      "no-compare-neg-zero": "error",
      "no-cond-assign": "error",
      "no-confusing-arrow": "error",
      "no-const-assign": "error",
      "no-constant-binary-expression": "error",
      "no-constant-condition": "error",
      "no-constructor-return": "error",
      "no-continue": "off",
      "no-control-regex": "error",
      "no-debugger": "error",
      "no-delete-var": "error",
      "no-div-regex": "error",
      "no-dupe-args": "error",
      "no-dupe-class-members": "error",
      "no-dupe-else-if": "error",
      "no-dupe-keys": "error",
      "no-duplicate-case": "error",
      "no-duplicate-imports": "error",
      "no-else-return": "error",
      "no-empty": "error",
      "no-empty-character-class": "error",
      "no-empty-function": "off",
      "no-empty-pattern": "error",
      "no-empty-static-block": "error",
      "no-eq-null": "error",
      "no-eval": "error",
      "no-ex-assign": "error",
      // "no-extend-native": [
      //   "error"
      // ],
      "no-extra-bind": "error",
      "no-extra-boolean-cast": "error",
      "no-extra-label": "error",
      "no-extra-semi": "error",
      "no-fallthrough": "off",
      "no-floating-decimal": "error",
      "no-func-assign": "error",
      "no-global-assign": "error",
      "no-implicit-coercion": "error",
      "no-implicit-globals": "error",
      "no-implied-eval": "error",
      "no-import-assign": "error",
      "no-inline-comments": [
        "error",
        {
          "ignorePattern": "type"
        }
      ],
      "no-inner-declarations": "error",
      "no-invalid-regexp": "error",
      "no-invalid-this": "error",
      "no-irregular-whitespace": "error",
      "no-iterator": "error",
      "no-label-var": "error",
      "no-labels": "error",
      "no-lone-blocks": "error",
      "no-lonely-if": "error",
      "no-loop-func": "error",
      "no-loss-of-precision": "error",
      "no-misleading-character-class": "error",
      "no-mixed-operators": "error",
      "no-mixed-requires": "error",
      "no-mixed-spaces-and-tabs": "error",
      "no-multi-assign": "error",
      "no-multi-spaces": "error",
      "no-multi-str": "error",
      "no-multiple-empty-lines": [
        "error", {
          "max": 1,
          "maxEOF": 0,
          "maxBOF": 0
        }
      ],
      "no-native-reassign": "error",
      "no-negated-condition": "error",
      "no-negated-in-lhs": "error",
      // "no-new": [
      //   "error"
      // ],
      "no-new-func": "error",
      "no-new-native-nonconstructor": "error",
      "no-new-object": "error",
      "no-new-require": "error",
      "no-new-symbol": "error",
      "no-new-wrappers": "error",
      "no-nonoctal-decimal-escape": "error",
      "no-obj-calls": "error",
      "no-object-constructor": "error",
      "no-octal": "error",
      "no-octal-escape": "error",
      "no-path-concat": "error",
      "no-plusplus": "error",
      "no-process-env": "error",
      "no-process-exit": "error",
      "no-proto": "error",
      "no-prototype-builtins": "error",
      "@typescript-eslint/no-redeclare": "error",
      "no-regex-spaces": "error",
      "no-restricted-exports": "error",
      "no-restricted-globals": "error",
      "no-restricted-imports": ["error", { patterns: [RELATIVE_IMPORT] }],
      "no-restricted-modules": "error",
      "no-restricted-properties": "error",
      "no-restricted-syntax": ["error", ...BOOLEAN_FLAG_PARAMETERS, ...READONLY_BEHAVIOR],
      "@typescript-eslint/max-params": ["error", { max: 3 }],
      "no-return-assign": "error",
      "no-return-await": "error",
      "no-script-url": "error",
      "no-self-assign": "error",
      "no-self-compare": "error",
      "no-sequences": "error",
      "no-setter-return": "error",
      "no-shadow": "error",
      "no-shadow-restricted-names": "error",
      "no-spaced-func": "error",
      "no-sparse-arrays": "error",
      // "no-sync": "error",
      "no-tabs": "error",
      "no-template-curly-in-string": "error",
      "no-this-before-super": "error",
      "no-throw-literal": "error",
      "no-trailing-spaces": "error",
      "no-undef-init": "error",
      "no-underscore-dangle": "error",
      "no-unexpected-multiline": "error",
      "no-unmodified-loop-condition": "error",
      "no-unneeded-ternary": "error",
      "no-unreachable": "error",
      "no-unreachable-loop": "error",
      "no-unsafe-finally": "error",
      "no-unsafe-negation": "error",
      "no-unsafe-optional-chaining": "error",
      "no-unused-labels": "error",
      "no-useless-assignment": "error",
      "no-useless-backreference": "error",
      "no-useless-call": "error",
      "no-useless-catch": "error",
      "no-useless-computed-key": "error",
      "no-useless-concat": "error",
      "no-useless-constructor": "error",
      // "no-useless-escape": [
      //   "error"
      // ],
      "no-useless-rename": "error",
      "no-useless-return": "error",
      "no-var": "error",
      "no-void": ["error", { allowAsStatement: true }],
      "no-warning-comments": "error",
      "no-whitespace-before-property": "error",
      "no-with": "error",
      "nonblock-statement-body-position": "error",
      // "object-curly-newline": [
      //   "error",
      //   {
      //     "ObjectExpression": {
      //       "multiline": true,
      //       "minProperties": 1
      //     }
      //   }
      // ],
      // "object-curly-spacing": "error",
      // "object-property-newline": "error",
      "object-shorthand": "error",
      "one-var-declaration-per-line": "error",
      "operator-assignment": "error",
      "operator-linebreak": "error",
      "prefer-arrow-callback": "error",
      "prefer-const": "error",
      "prefer-exponentiation-operator": "error",
      "prefer-numeric-literals": "error",
      "prefer-object-has-own": "error",
      "prefer-object-spread": "error",
      "prefer-promise-reject-errors": "error",
      // "prefer-reflect": [
      //   "error"
      // ],
      "prefer-regex-literals": "error",
      "prefer-rest-params": "error",
      "prefer-spread": "error",
      "prefer-template": "error",
      "quotes": "error",
      "require-atomic-updates": "error",
      "require-await": "error",
      "require-yield": "error",
      "rest-spread-spacing": "error",
      "semi": "off",
      "@stylistic/semi": ["error", "always"],
      "semi-spacing": "error",
      "semi-style": "error",
      "sort-imports": [
        "error", {
          // "memberSyntaxSortOrder": ["none", "all", "multiple", "single"]
        }
      ],
      "sort-vars": "error",
      "space-before-blocks": "error",
      "space-before-function-paren": [
        "error",
        "never"
      ],
      "space-in-parens": "error",
      "space-infix-ops": "error",
      "space-unary-ops": "error",
      "spaced-comment": "error",
      "switch-colon-spacing": "error",
      "symbol-description": "error",
      "template-curly-spacing": "error",
      "template-tag-spacing": "error",
      "unicode-bom": "error",
      "use-isnan": "error",
      "valid-typeof": "error",
      "vars-on-top": "error",
      "wrap-iife": "error",
      "wrap-regex": "error",
      "yield-star-spacing": "error",
      "yoda": "error",
      "padding-line-between-statements": [
        "error",
        {
          blankLine: "always",
          prev: ["const", "let", "class", "function"],
          next: "*"
        },
        {
          blankLine: "any",
          prev: ["const", "let", "var"],
          next: ["const", "let", "var"]
        },
        {
          blankLine: "always",
          prev: "*",
          next: ["for", "if", "while", "function", "class"]
        },
        {
          blankLine: "never",
          prev: "*",
          next: "return"
        }
      ],
      "no-console": [
        "warn",
        {
          allow: ["warn", "error"]
        }
      ],
      "multiline-comment-style": "off",
      // "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/explicit-function-return-type": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          ignoreRestSiblings: true
        }
      ],
      "@typescript-eslint/naming-convention": [
        "error",
        { selector: "default", format: ["camelCase"], leadingUnderscore: "allow" },
        { selector: "variable", format: ["camelCase", "UPPER_CASE", "PascalCase"], leadingUnderscore: "allow" },
        {
          selector: "variable",
          modifiers: ["const", "global"],
          types: ["boolean"],
          format: ["UPPER_CASE"]
        },
        {
          selector: "variable",
          types: ["boolean"],
          filter: {
            regex: "(Changed|Enabled|Disabled|Visible|Hidden|Loaded|Ready|Done|Open|Active|Selected|Pending|Allowed|Required|Found|Empty|Valid)$",
            match: true
          },
          format: ["camelCase"]
        },
        {
          selector: "variable",
          types: ["boolean"],
          format: ["PascalCase"],
          prefix: [
            "is", "has", "should", "can", "was", "did", "will", "must", "on",
            "using", "requires", "needs", "allows", "in", "are", "supports",
            "overflows", "includes", "contains", "exceeds", "matches", "offers", "links",
            "favorited", "owns"
          ]
        },
        { selector: "parameter", format: ["camelCase"], leadingUnderscore: "allow" },
        { selector: "function", format: ["camelCase", "PascalCase"] },
        { selector: "typeLike", format: ["PascalCase"] },
        { selector: "enumMember", format: ["camelCase", "PascalCase", "UPPER_CASE"] },
        { selector: ["objectLiteralProperty", "objectLiteralMethod"], format: null },
        { selector: "typeProperty", format: ["camelCase"], leadingUnderscore: "allow" },
        { selector: "classProperty", format: ["camelCase", "UPPER_CASE"], leadingUnderscore: "allow" },
        { selector: "classMethod", format: ["camelCase"] },
        { selector: "import", format: ["camelCase", "PascalCase", "UPPER_CASE"] }
      ],

      "@typescript-eslint/explicit-member-accessibility": [
        "error", {
          "accessibility": "explicit",
          "overrides": {
            // "accessors": "off",
            "constructors": "no-public",
            "methods": "explicit",
            "properties": "explicit",
            "parameterProperties": "explicit"
          }
        }
      ],
      "@typescript-eslint/member-ordering": [
        "error", {
          default: [
            // "public-static-field",
            // "protected-static-field",
            // "private-static-field",

            // "public-static-method",
            // "protected-static-method",
            // "private-static-method",

            // "public-instance-field",
            // "protected-instance-field",
            // "private-instance-field",

            // "public-constructor",
            // "protected-constructor",
            // "private-constructor",

            // "public-instance-method",
            // "protected-instance-method",
            // "private-instance-method"

            // Index signature
            "signature",
            "call-signature",

            // === All static members before all non-static ===

            // Static fields
            "public-static-field",
            "protected-static-field",
            "private-static-field",
            "#private-static-field",

            // Static initialization
            "static-initialization",

            // Static getters / setters
            "public-static-get",
            "protected-static-get",
            "private-static-get",
            "#private-static-get",

            "public-static-set",
            "protected-static-set",
            "private-static-set",
            "#private-static-set",

            "static-accessor",

            // Static methods
            "public-static-method",
            "protected-static-method",
            "private-static-method",
            "#private-static-method",

            // === Instance fields ===
            "public-decorated-field",
            "protected-decorated-field",
            "private-decorated-field",

            "public-instance-field",
            "protected-instance-field",
            "private-instance-field",
            "#private-instance-field",

            "public-abstract-field",
            "protected-abstract-field",

            "public-field",
            "protected-field",
            "private-field",
            "#private-field",

            "instance-field",
            "abstract-field",

            "decorated-field",

            "field",

            // Constructors
            "public-constructor",
            "protected-constructor",
            "private-constructor",

            "constructor",

            // Instance accessors
            "public-decorated-accessor",
            "protected-decorated-accessor",
            "private-decorated-accessor",

            "public-instance-accessor",
            "protected-instance-accessor",
            "private-instance-accessor",
            "#private-instance-accessor",

            "public-abstract-accessor",
            "protected-abstract-accessor",

            "public-accessor",
            "protected-accessor",
            "private-accessor",
            "#private-accessor",

            "instance-accessor",
            "abstract-accessor",

            "decorated-accessor",

            "accessor",

            // Instance getters
            "public-decorated-get",
            "protected-decorated-get",
            "private-decorated-get",

            "public-instance-get",
            "protected-instance-get",
            "private-instance-get",
            "#private-instance-get",

            "public-abstract-get",
            "protected-abstract-get",

            "public-get",
            "protected-get",
            "private-get",
            "#private-get",

            "instance-get",
            "abstract-get",

            "decorated-get",

            "get",

            // Instance setters
            "public-decorated-set",
            "protected-decorated-set",
            "private-decorated-set",

            "public-instance-set",
            "protected-instance-set",
            "private-instance-set",
            "#private-instance-set",

            "public-abstract-set",
            "protected-abstract-set",

            "public-set",
            "protected-set",
            "private-set",
            "#private-set",

            "instance-set",
            "abstract-set",

            "decorated-set",

            "set",

            // Instance methods
            "public-decorated-method",
            "protected-decorated-method",
            "private-decorated-method",

            "public-instance-method",
            "protected-instance-method",
            "private-instance-method",
            "#private-instance-method",

            "public-abstract-method",
            "protected-abstract-method",

            "public-method",
            "protected-method",
            "private-method",
            "#private-method",

            "instance-method",
            "abstract-method",

            "decorated-method",

            "method"
          ]
        }
      ]
    }
  },
  {
    files: ["scripts/**/*.ts", ".scripts/**/*.ts", "**/*.test.{ts,tsx}"],
    rules: {
      "no-console": "off"
    }
  },
  {
    files: ["**/*.test.{ts,tsx}"],
    plugins: { local },
    rules: {
      "local/no-vitest-environment": "error",
      "no-restricted-globals": ["error", ...TEST_TIME_GLOBALS],
      "no-restricted-syntax": ["error", ...BOOLEAN_FLAG_PARAMETERS, CALLED_ONCE, FAKE_TIMERS]
    }
  },
  ...LAYER_BOUNDARIES,
  {
    files: ["src/adapters/browser/ports/scheduler/browser_scheduler.test.ts"],
    rules: {
      "no-restricted-globals": "error",
      "no-restricted-syntax": ["error", ...BOOLEAN_FLAG_PARAMETERS, CALLED_ONCE]
    }
  },
  {
    files: ["src/core/**/*.{ts,tsx}"],
    ignores: ["src/**/*.test.{ts,tsx}", "src/**/testing/**"],
    rules: {
      "no-restricted-globals": ["error", ...TIME_GLOBALS],
      "no-restricted-properties": ["error", ...DOM_SEARCHES, ...TIME_PROPERTIES]
    }
  },
  {
    files: ["src/core/domain/search/testing/fruit_corpus.ts"],
    rules: {
      "@stylistic/max-len": "off"
    }
  },
  {
    files: ["src/core/domain/post/post.ts", "src/adapters/frozen_cobalt/wire/frozen_cobalt_post.ts"],
    rules: {
      "@typescript-eslint/naming-convention": [
        "error",
        { selector: "typeProperty", format: null },
        { selector: "typeLike", format: ["PascalCase"] }
      ]
    }
  }
]);
