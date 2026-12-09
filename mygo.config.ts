import { defineConfig } from "mygo-cli";

export default defineConfig({
  name: "Sift",
  identifier: "com.jarin.me.sift",
  version: "0.1.0",
  license: "MIT",
  devUrl: "http://localhost:5173",
  devCommand: "bun run dev:web",
  buildCommand: "bun run build:web",
  frontendDist: "dist",
  bindings: "src/mygo.ts",
  out: "build",
  resourcesExclude: ["logo-concepts"],
  linux: {
    comment: "Clean and organize folders safely without permanent deletion",
    categories: ["Utility", "System"],
    command: "sift",
  },
});
