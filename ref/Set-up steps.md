# Setting up the Clarity Compass app

This takes about 15 minutes, once. Rajiv can do it.

**Use the npathwaysdecoded Google account.** It already has edit access to DF_Protocol_V2, and the app will not depend on one person's own account. The app works with this account's permissions, so protect the account with 2-step verification.

## Create the app

1. Sign in to that account and open script.google.com. Press **New project** and name it "Clarity Compass team desk".
2. Delete everything in `Code.gs`. Paste in the full text of the `Code.gs` file.
3. Press **+** beside Files, choose **HTML**, and name it `Index`. Delete what is there and paste in the full text of `Index.html`. Open the file in Notepad to copy its text, not in a browser.
4. Check `OWNER` near the top of `Code.gs`. The email there is how Dante signs in.
5. Open Project Settings (the gear) and check that the time zone is India.
6. Press Save.

## Create the first sign-in

7. In `Code.gs`, choose **setup** in the function list at the top and press **Run**.
8. Google will ask for permission. It may say the app is not verified, because it is your own script. Check that it shows your project's name, then choose Advanced and continue.
9. The access code for Dante appears in the Execution log. Copy it and send it to him privately.

This also creates a sheet named "Clarity Compass app data - do not edit" in the account's Drive. Do not share or edit it.

## Get the link

10. Press **Deploy**, then **New deployment**. Choose type **Web app**.
11. Set **Execute as** to **Me**. Set **Who has access** to **Anyone**. Do not choose "Anyone with Google account".
12. Press Deploy and copy the link ending in `/exec`. This is the link for the team.

"Anyone" means that anyone can reach the sign-in page. Client records and leads open only after signing in.

## Check it before the team uses it

- Open the link in a private window and sign in as Dante.
- Add a test client with your own phone number and save it to the DF sheet. Check the new row in Sector 1, including its dates, then delete the row.
- In Admin, add a test person without DF sheet access. Sign in as that person and check that no leads show.

## When someone joins

1. In Admin, add the person with their organisation and what they can do. They cannot sign in yet.
2. After onboarding, press **Give login details** against their name. The app makes a message with the link, their email and their access code.
3. Press **Email it to them**, or copy the message into a private WhatsApp chat. The list then shows whether they have signed in.
4. When someone leaves, press **Make inactive**. Their access stops immediately.

Emails go out from the account that set up the app, so tell people to check spam the first time.

## Later

- **Dante lost his code:** run **newOwnerCode** in the editor and read the log.
- **Someone else lost their code:** an admin presses **New login details** against their name.
- **Changing the app:** paste the new files, then Deploy, **Manage deployments**, Edit, **New version**. The link stays the same.
- **The link shows a Google Drive error:** the person may be signed in to several Google accounts. Ask them to open it in a private window.
