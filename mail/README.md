# Sign-in codes by email

Anyone on the course list (students and staff) can sign in at `/login/code`: they type their
university address, get a 6-digit code by mail, and type it. Useful when the Google sign-in does not
work, and for staff whose address is not a Google account (tauex). Codes go only to roster
rows, last 10 minutes, allow 5 tries, and at most one per minute and 5 per hour per address.

The mail is sent from the owner's Gmail by `apps-script.gs` (free; Google allows
1,500 recipients a day from a Workspace account such as mail.tau.ac.il, 100 from a personal Gmail).

1. script.google.com -> New project, name it "FourierLingo mail". Paste `apps-script.gs`, save.
2. Pick `setup` in the function list, Run, allow the permissions. Copy the secret from the log.
3. Deploy -> New deployment -> Web app. Execute as: Me. Who has access: Anyone. Copy the URL.
4. Vercel (student project) -> Settings -> Environment Variables: `MAIL_SCRIPT_URL` = the URL,
   `MAIL_SCRIPT_SECRET` = the secret. Redeploy. The login page then shows the code button.

After editing the script, deploy a new version (Deploy -> Manage deployments -> edit -> New version)
so the URL keeps working with the new code.
