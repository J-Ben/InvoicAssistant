'use strict';
// OneSignal (react-native-onesignal) : pas d'inscription aux notifications dans le canevas.
// Toute l'API (OneSignal.Notifications.addEventListener, OneSignal.User.addTag…) est sans effet ;
// les lectures qui renvoient une promesse dans l'API v5 (getTags, getPermissionAsync…) en renvoient
// une aussi, avec une valeur neutre : `OneSignal.User.getTags().then(…)` ne plante pas.
const { deepShim } = require('./_shim');

const LogLevel = { None: 0, Fatal: 1, Error: 2, Warn: 3, Info: 4, Debug: 5, Verbose: 6 };
const pushSubscription = deepShim('OneSignal.User.pushSubscription', {
  getIdAsync: async () => null,
  getTokenAsync: async () => null,
  getOptedInAsync: async () => false,
});
const User = deepShim('OneSignal.User', {
  getTags: async () => ({}),
  getOnesignalId: async () => null,
  getExternalId: async () => null,
  pushSubscription,
});
const Notifications = deepShim('OneSignal.Notifications', {
  getPermissionAsync: async () => false,
  canRequestPermission: async () => false,
  requestPermission: async () => false,
  permissionNative: async () => 0,
});
module.exports = deepShim('react-native-onesignal', { LogLevel, OneSignal: deepShim('OneSignal', { LogLevel, User, Notifications }) });
