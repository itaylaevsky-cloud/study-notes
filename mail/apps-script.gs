// FourierLingo - sends staff sign-in codes from the owner's Gmail.
// Runs as an Apps Script web app (free). The app server POSTs {secret, to, code, minutes, app}.
// Setup: see mail/README.md. Run setup() once, copy the secret it prints into Vercel.

// Codes go only to university addresses, even if the secret ever leaks.
var ALLOWED_TO = /^[^\s@]+@([a-z0-9-]+\.)*tau\.ac\.il$/i;

function setup() {
  var secret = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('SECRET', secret);
  // Sending one mail to yourself also asks Google for the permission to send mail.
  MailApp.sendEmail(Session.getActiveUser().getEmail(), 'FourierLingo: הסקריפט מוכן', 'אם המייל הזה הגיע, שליחת הקודים עובדת.');
  Logger.log('MAIL_SCRIPT_SECRET = ' + secret);
}

function doPost(e) {
  var out = function (o) {
    return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  };
  try {
    var req = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty('SECRET');
    if (!secret || req.secret !== secret) return out({ ok: false, error: 'secret' });
    var to = String(req.to || '').trim().toLowerCase();
    var code = String(req.code || '');
    if (!ALLOWED_TO.test(to)) return out({ ok: false, error: 'address' });
    if (!/^\d{6}$/.test(code)) return out({ ok: false, error: 'code' });
    var app = String(req.app || 'FourierLingo').slice(0, 40);
    var minutes = Number(req.minutes) || 10;
    var html =
      '<div dir="rtl" style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#1f2937">' +
      '<p>שלום,</p><p>קוד הכניסה שלך ל-' + app + ':</p>' +
      '<p style="font-size:32px;font-weight:bold;letter-spacing:6px;color:#1f3a5f;direction:ltr;text-align:right">' + code + '</p>' +
      '<p>הקוד תקף ל-' + minutes + ' דקות. אם לא ביקשת להיכנס, אפשר להתעלם מהמייל.</p></div>';
    MailApp.sendEmail({
      to: to,
      subject: code + ' - קוד הכניסה שלך ל-' + app,
      htmlBody: html,
      body: 'קוד הכניסה שלך ל-' + app + ': ' + code + ' (תקף ל-' + minutes + ' דקות)',
      name: app,
    });
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, error: 'failed' });
  }
}
