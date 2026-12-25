# Standalone app: honest review

For Dante only.

## What is weakest

**It has not run on Google yet.** I tested the full app against a stand-in for Google's services: sign-in, adding people, access limits, saving clients and saving to the DF sheet. I cannot deploy it from here. The checks in "Set-up steps" matter.

**Sign-in is by email and access code only.** There is no second step. Anyone who gets a person's code can sign in as them until an admin replaces the code or makes the person inactive. Both take effect immediately. Send login details privately, never in a group. An emailed or WhatsApp code also stays in that chat, so ask people to delete the message after they save the code.

**You will hold data on students under 18 in one Google account.** Keep the data sheet unshared, and decide how long you will keep records. Please have a lawyer check your parental consent steps.

## What I would do differently if it were mine

I would use this for three months with your present team. If it is used every day, I would then move to a CRM such as Zoho, which you have already mentioned. This app has no reminders, reports or automatic follow-ups, and I would not grow it into a CRM.

I would give DF sheet access only to those who call leads, since that opens all 337 names and phone numbers.

## What I am unsure of

1. **The list of organisations.** The app starts with Skillinum Falcon LLP, nPathways Global, Little Sunbirds Preschool and ADG Fundamentals. I was not sure about ADG, since you are moving it out of nPathways. Delete or rename any of them in Admin.
2. **Your sign-in email.** You typed "gmial.com". I used deepakrajaa2010@gmail.com, which is the address that can edit the DF sheet.
3. **Speed.** Google Apps Script is slower than a normal website. Expect a short wait on opening and saving.

## Still open from before

- Sector 2 notes in the DF sheet can attach to the wrong lead. This app does not fix that.
- Clients entered in the version inside Claude do not move across by themselves.
- Offer suggestions are still planned mainly for Classes 9 to 12, not for the Edhike study abroad leads.

## Hosting on your own site

**The link between your site and Google is not tested live.** I tested it only against a stand-in. This is the step most likely to need a correction, so check it before you give anyone a login.

**Your address does not move the data.** Client records and leads stay in the Google account. Anyone who can change files on your hosting could alter the sign-in page and collect codes, so limit who has hosting access.

If it were mine, I would first run the plain Google link for a week with two people, and then move to the subdomain. The app is the same in both places.
