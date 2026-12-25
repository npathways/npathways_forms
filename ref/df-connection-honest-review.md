# DF sheet connection: honest review

For Dante only. Checked against DF_Protocol_V2 on 22 December 2026.

## What is weakest

**Sector 2 can attach notes to the wrong lead.** This problem is in the sheet already, and the connection did not cause it. Columns A to G in Sector 2 are filled by a formula from Sector 1. Columns H to M (Onboard Handler, Call Summary and so on) are typed by hand beside it. When a lead higher up in Sector 1 is marked "Sector 2", or moved out of it, the formula rows shift and the typed notes stay where they are. Sector 3 has the same design. Five Sector 2 rows have typed entries today, so this is the cheapest time to fix it. Ask Khushi to check those five.

**Saving is not tested on the live sheet.** I tested finding, adding and failed saves on a mock copy. I read the live sheet but wrote nothing to it. Do the first save on a lead you can check.

## What I would do differently if it were mine

I would give each lead a fixed ID, and keep all stages on one row of one tab. Sectors 2 and 3 would then be filtered views, and notes could not move. Rajiv can do this before more notes are added.

I left Lead Status out of the desk on purpose. Changing it from the desk would trigger the shifting described above.

## What I am unsure of

1. **Whether these leads suit Clarity Compass.** 330 of the 337 leads are from Edhike and 7 have no source. The remarks I read are mostly graduates asking about study abroad. The desk was planned mainly around Classes 9 to 12, so its offer suggestions may not suit them.
2. **Team access.** The desk is private to you. Each person needs a Claude account that can open it, and their own Google Sheets connection with edit access to the DF sheet. I could not check their Claude accounts.
3. **How dates will look on newly added rows.** Check the first one.

## Other things I saw in the sheet

- 36 leads in Sector 1 have no status.
- 5 leads marked "Sector 2" have no handover date.
- "Tamil Nadu" is spelled in three ways, which will split any count by location.
