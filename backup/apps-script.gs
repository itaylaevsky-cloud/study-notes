/**
 * Study Notes - weekly backup into this Google Drive (folder "Study Notes backup").
 * Every week: a full JSON copy of all study data (the last 8 weeks are kept). Steps: backup/README.md.
 */
const APP_URL = "https://study-notes-one-delta.vercel.app"; // the app's address (check it in Vercel)
const FOLDER_NAME = "Study Notes backup";
const KEEP_JSON_COPIES = 8;

/** Run this once by hand: it sets the weekly schedule and makes the first backup. */
function setup() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("backup").timeBased().everyWeeks(1).onWeekDay(ScriptApp.WeekDay.FRIDAY).atHour(4).create();
  backup();
}

function backup() {
  const token = PropertiesService.getScriptProperties().getProperty("BACKUP_TOKEN");
  if (!token) throw new Error("Missing BACKUP_TOKEN: Project Settings > Script properties");
  const res = UrlFetchApp.fetch(APP_URL + "/api/backup/export", { headers: { Authorization: "Bearer " + token }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error("Export failed: " + res.getResponseCode() + " " + res.getContentText().slice(0, 300));

  const root = folder_(DriveApp.getRootFolder(), FOLDER_NAME);
  const stamp = Utilities.formatDate(new Date(), "Asia/Jerusalem", "yyyy-MM-dd");
  root.createFile("study-notes-" + stamp + ".json", res.getContentText(), "application/json");

  // Keep only the newest copies.
  const files = [];
  const it = root.getFilesByType("application/json");
  while (it.hasNext()) files.push(it.next());
  files.sort((a, b) => b.getDateCreated() - a.getDateCreated());
  files.slice(KEEP_JSON_COPIES).forEach((f) => f.setTrashed(true));
}

function folder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}
