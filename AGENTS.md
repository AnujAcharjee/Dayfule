# Dayfule

Dayfule is an Expo and React Native app with a local SQLite database and an Android home-screen widget. Prioritize mobile usability, performance, and Android/iOS compatibility.

- Read [Expo project rules](.agent/rule/expo.md) before changing mobile code. Check the installed SDK and read its versioned docs before using Expo, EAS, or React Native APIs.
- The Expo project lives in `mobile/`. Keep routes in `mobile/src/app/` and shared code outside it. Use Expo Router for navigation.
- Use `expo install` for mobile dependencies. Configure native behavior through Expo config and config plugins.
- Store all user data strictly on the user's device in local SQLite (`dayfule.db`). Keep the app completely offline with no internet access, network requests, or external data collection to protect user privacy.
- Run `npx expo lint` and `npx tsc --noEmit` from `mobile/` before declaring work complete. Report any check you could not run.
- Read [V2_PLAN.md](V2_PLAN.md) when working on V2 features.
