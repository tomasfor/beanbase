# Capacitor Android setup

BeanBase packages the Vite React app as an Android app with Capacitor 8.
`capacitor.config.ts` sets the application ID to `com.beanbase.app`, the app
name to `BeanBase`, and uses Vite's `dist` output as the native web assets.

## Requirements

- Node.js 22 or later.
- Android Studio with the Android SDK and a compatible Android platform
  installed.
- A JDK supported by the installed Android Gradle Plugin (Android Studio's
  bundled JBR is recommended).

## First-time setup

Install dependencies and generate the Android project once:

```sh
npm install
npm run android:setup
```

`android:setup` builds the web app and runs `cap add android`. It is only for
initial setup; do not run it again after the `android/` project exists.

Generated Android project files under `android/` are part of the app and should
be kept in source control. Local Gradle state, `local.properties`, and IDE
metadata are ignored.

## Build and run

After changing the web app, run:

```sh
npm run cap:sync
```

This builds the Vite app and copies `dist` into the native Android project.
Open the project in Android Studio with:

```sh
npm run android:open
```

To build and launch directly on a connected device or emulator:

```sh
npm run android:run
```

The Android SDK and JDK must be installed and discoverable by Gradle for these
native commands. Backend provisioning is separate; configure the intended
Amplify environment and generate `amplify_outputs.json` before building if the
mobile app should connect to Amplify.
