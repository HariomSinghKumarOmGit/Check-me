import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.checkme.tracker",
  appName: "Check me",
  webDir: "out",
  backgroundColor: "#09090b",
  server: {
    androidScheme: "https",
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    LocalNotifications: {
      smallIcon: "ic_stat_check_me",
      iconColor: "#3b82f6",
      sound: "default",
    },
  },
};

export default config;
