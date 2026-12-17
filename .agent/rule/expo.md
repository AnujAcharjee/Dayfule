# Expo project rules

## SDK and dependencies

Read the Expo major version in `mobile/package.json` before touching an Expo, EAS, or React Native API. Open `https://docs.expo.dev/versions/v<major>.0.0/` and check the page for that API. Use the [Expo documentation index](https://docs.expo.dev/llms.txt) for topics outside the SDK reference.

Use `npx expo install <package>` for SDK-compatible dependencies and prefer Expo modules where they fit. Check available skills before adding dependencies. If the project switches to Bun and has a `bun.lock`, use `bunx` for CLI commands.

## Routing

Use Expo Router for all navigation. Put screens and navigator layouts in `src/app/`. Keep components, hooks, database code, and utilities outside the route tree. Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`. [Expo Router guide](https://docs.expo.dev/router/introduction/)

## Native builds and releases

When `ios/` and `android/` are generated, configure native behavior in `app.json` and config plugins. Expo Go supports its bundled native modules. Use a development build after adding native code that Expo Go does not bundle. Build locally with `npx expo run:android` or `npx expo run:ios`, or in the cloud with `npx eas-cli@latest build --profile development`.

Use `npx eas-cli@latest build`, `submit`, and `update` for EAS builds, store submissions, and over-the-air updates. With Bun, use `bunx eas-cli`. [EAS guide](https://docs.expo.dev/eas/)

## Commands

Run these commands from `mobile/`.

| Task | Command |
| --- | --- |
| Start development server | `npx expo start` |
| Lint | `npx expo lint` |
| Typecheck | `npx tsc --noEmit` |
| Diagnose dependencies and configuration | `npx expo-doctor` |
| Align incompatible dependencies | `npx expo install --fix` |
