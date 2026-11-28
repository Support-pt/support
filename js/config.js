/*
 * SUPPORT Physiotherapy Center – app settings.
 * Edit this file to change the center name, phone number or PIN.
 * (اقرأ README.md للشرح بالعربي)
 */
window.SUPPORT_CONFIG = {
  centerNameAr: 'مركز الإسناد للعلاج الطبيعي',
  centerNameEn: 'SUPPORT Physiotherapy Center',

  // Phone shown in the PDF footer and at the bottom of the patient page.
  // Leave empty ('') to hide it. Example: '0790000000'
  phone: '0790070797 / 0797293519',

  // SHA-256 hash of the therapist PIN. Current PIN: 1112.
  // To get a new hash, open the site and use: tools/pin-hash.html
  pinHash: 'fe91a760983d401d9b679fb092b689488d1f46d92f3af5e9e93363326f3e8aa4',

  // How many days the device stays unlocked after entering the PIN.
  pinRememberDays: 30,

  // Optional: full public address of the site, e.g. 'https://USERNAME.github.io/support/'
  // Leave empty to use the current address automatically.
  siteUrl: '',

  // Where the website lives on GitHub. «نشر على الموقع» saves exercises there (needs a token, see README).
  github: { owner: 'Support-pt', repo: 'support', branch: 'main' },

  // Country code used to turn a local number (07xxxxxxxx) into a WhatsApp number.
  countryCode: '962'
};
