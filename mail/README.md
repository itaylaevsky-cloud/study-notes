# Staff sign-in codes by email

Staff whose address is not a Google account (tauex) sign in at `/login/staff`: they type their
address, get a 6-digit code by mail, and type it. Codes go only to roster rows with role staff or
lecturer, last 10 minutes, allow 5 tries, and at most one per minute and 5 per hour per address.

The mail is sent from the owner's Gmail by `apps-script.gs` (free, about 100 mails a day).

1. script.google.com -> New project, name it "FourierLingo mail". Paste `apps-script.gs`, save.
2. Pick `setup` in the function list, Run, allow the permissions. Copy the secret from the log.
3. Deploy -> New deployment -> Web app. Execute as: Me. Who has access: Anyone. Copy the URL.
4. Vercel (student project) -> Settings -> Environment Variables: `MAIL_SCRIPT_URL` = the URL,
   `MAIL_SCRIPT_SECRET` = the secret. Redeploy. The login page then shows the staff code link.

After editing the script, deploy a new version (Deploy -> Manage deployments -> edit -> New version)
so the URL keeps working with the new code.
