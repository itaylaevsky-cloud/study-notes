# Weekly backup to Google Drive

A small Google Apps Script in Yarden's own Drive (yardenraz15@gmail.com) downloads all study data
every Friday and saves it as a JSON file in a folder "Study Notes backup" (the last 8 are kept).

1. Make up a long random password (for example 30 letters and digits). This is the backup token.
2. Vercel, project study-notes: Settings > Environment Variables > add `BACKUP_TOKEN` with that password. Then Deployments > Redeploy.
3. script.google.com (signed in as yardenraz15@gmail.com) > New project. Name it "Study Notes backup".
4. Delete what's there and paste `apps-script.gs`. Check that `APP_URL` is the app's address.
5. Project Settings (gear) > Script properties > Add: `BACKUP_TOKEN` = the same password.
6. Back in the editor, choose the function `setup` and press Run. Allow access when Google asks.
   The first backup appears in Drive right away, then every Friday.
