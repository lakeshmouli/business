/**
 * Niyansh Real Estates — Google Sheets Lead Logger
 * Paste this into Extensions -> Apps Script inside your Google Sheet.
 * Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone.
 * Copy the resulting /exec URL into js/config.js -> googleSheetUrl.
 */

function safeCell(value) {
  const s = String(value == null ? '' : value).trim();
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheets()[0];

    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        'Timestamp (IST)',
        'Name',
        'Phone',
        'Interest',
        'Location',
        'Note / Plot Ref',
        'Language',
        'Source',
        'Page URL'
      ]);
    }

    const data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const istTime = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd-MM-yyyy hh:mm:ss a');

    sheet.appendRow([
      istTime,
      safeCell(data.name),
      "'+91 " + String(data.phone || '').replace(/\D/g, ''),
      safeCell(data.interest),
      safeCell(data.location),
      safeCell(data.note),
      safeCell(data.language),
      safeCell(data.source || 'Website'),
      safeCell(data.pageUrl)
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
