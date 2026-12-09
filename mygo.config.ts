import { defineConfig } from "mygo-cli";

const signingIdentity = process.env.MACOS_SIGNING_IDENTITY?.trim();
const notarizeProfile = process.env.MACOS_NOTARIZE_PROFILE?.trim();
const notarizeKeychain = process.env.MACOS_NOTARIZE_KEYCHAIN?.trim();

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
  ...(signingIdentity || notarizeProfile
    ? {
        macos: {
          ...(signingIdentity ? { signingIdentity } : {}),
          ...(notarizeProfile
            ? {
                notarize: {
                  keychainProfile: notarizeProfile,
                  ...(notarizeKeychain ? { keychain: notarizeKeychain } : {}),
                },
              }
            : {}),
        },
      }
    : {}),
  linux: {
    comment: "Clean and organize folders safely without permanent deletion",
    categories: ["Utility", "System"],
    command: "sift",
  },
});
