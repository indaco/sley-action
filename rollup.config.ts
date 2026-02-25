import commonjs from "@rollup/plugin-commonjs";
import nodeResolve from "@rollup/plugin-node-resolve";
import typescript from "@rollup/plugin-typescript";

export default {
  input: "src/index.ts",
  output: {
    file: "dist/index.js",
    format: "cjs",
    sourcemap: true,
  },
  plugins: [
    // Override tsconfig's NodeNext with ESNext/bundler so rollup handles
    // module resolution at build time (tsconfig's NodeNext is for IDE/tsc).
    typescript({ module: "ESNext", moduleResolution: "bundler" }),
    nodeResolve({ preferBuiltins: true }),
    commonjs(),
  ],
};
