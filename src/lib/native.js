import { Capacitor, registerPlugin } from "@capacitor/core";

// Native side: android/app/src/main/java/com/gymtracker/app/WorkoutNotificationPlugin.java
const WorkoutNotification = registerPlugin("WorkoutNotification");

export const isNative = () => Capacitor.isNativePlatform();

export function showWorkoutNotification(opts) {
  if (!isNative()) return;
  WorkoutNotification.show(opts).catch(() => {});
}

export function hideWorkoutNotification() {
  if (!isNative()) return;
  WorkoutNotification.hide().catch(() => {});
}
