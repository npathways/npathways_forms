# Hosting the Clarity Compass app on your own site

Two parts work together. The **page** (`Index.html`) goes on your hosting. The **server part** (`Code.gs`) stays in Google, because it reads the DF sheet and keeps the client records. Ordinary web hosting cannot do that part by itself.

## Part 1: Google

1. Follow "Set-up steps" from start to finish, using the new files.
2. Copy the web app link that ends in `/exec`.

## Part 2: your hosting

3. Create a subdomain such as **desk.npathways.world** in your hosting panel, with SSL (https) on. Use a subdomain and not a folder of the main site, so that a problem in the main site's plugins or scripts cannot reach the team's sign-in.
4. Open `Index.html` in Notepad. Find `const API_URL="";` and paste the `/exec` link between the quotes. Save.
5. Rename the file to `index.html`, all small letters, and upload it to the subdomain's folder. In cPanel, use File Manager. On other hosts, use the file upload or deploy screen.
6. Open https://desk.npathways.world and sign in.

## Part 3: login messages

7. In `Code.gs`, set `APP_URL = 'https://desk.npathways.world/'`, so that login messages carry your address.
8. Press Deploy, **Manage deployments**, Edit, **New version**, Deploy. Do not make a "New deployment", because that changes the `/exec` link.

## The client check-in page

Upload `clarity-compass-check-in.html` to a separate public address, such as npathways.world/check-in/, with the file renamed to `index.html`. It needs no Google set-up.

## Please check

- The address begins with https.
- `Code.gs` and the review file are **not** uploaded to the hosting.
- The team desk is not linked from the public website or its menu. The page asks search engines not to list it.
- Sign in, save a test client and read the DF sheet once from the new address.

## If it does not work

- **"This page is not connected yet":** the `API_URL` line is empty.
- **"Could not reach the server":** the link does not end in `/exec`, or **Who has access** is not set to **Anyone**.
- **Changes to `Code.gs` do not show:** a new version was not deployed (step 8).
- **Your host blocks it:** some hosts set a content security policy. It must allow script.google.com and script.googleusercontent.com.
