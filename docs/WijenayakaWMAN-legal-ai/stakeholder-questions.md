# Legal module: proposed changes that need your approval

**To:** Ms. Pirapaharan A. Adshayani (Academic Supervisor), Mr. Akhila Wijesundara (Nova Solutions)
**From:** Akila (Legal Documentation & Compliance and AI Legal Assistant)
**Date:** 19 December 2026

BRD section 6.6 says that changes to the agreed scope must be approved before they are implemented. I propose the changes below. Please reply **yes** or **no** to each.

## Withdrawn (21 December 2026): evidence review

The earlier proposal to add a "Compliance Reviewer" who reads submitted evidence conflicted with **BR-37**, **BRL-03** and **SC-07**, and with the user classes in SRS 2.3. It is **withdrawn**. Business owners upload and keep evidence privately, and confirm requirements themselves. No other role, including the System Administrator, can read it. No answer is needed.

## Other changes

| # | Proposed change | Effect on SRS / BRD | Approve? |
|---|---|---|---|
| 2 | Legal sources, requirements and templates are published only after a second person (a System Administrator) approves them. Nobody approves their own work. | Adds an approval step to REQ-ASST-6 and BR-33 | |
| 3 | Withdrawn: the owner confirms every requirement themselves, with or without evidence. | None | n/a |
| 4 | An action plan where owners track actions, with priority, dates and status | New capability | |
| 5 | Compliance deadlines, in a list and calendar | New capability | |
| 6 | In-app reminders | New capability | |
| 7 | Owners can rate an assistant answer or report a problem with it | New capability | |
| 8 | The assistant answers legal questions only, not marketing or general business questions | Narrows BR-27 and SRS section 4.7 | |
| 9 | The assistant may also state facts from the owner's own checklist, labelled "From your records". Legal claims still need a citation. | Extends BR-28 and BRL-06, which limit it to the knowledge base | |

## One thing I need to agree with the team

The Legal module reads the selected business and its classification from the onboarding or business profile work. Who on the team provides this?

## To confirm: the Assistant disclaimer (added 20 December 2026)

The Assistant disclaimer ("General guidance only, not legal advice") was removed at the owner's request for a cleaner interface. SRS REQ-LEG-4 and BR-25, BR-31, BRL-04 and SC-09 still ask for it. **Supervisor to confirm.** To restore it, re-add the line in `legal-frontend/src/features/assistant/MessageList.tsx` (and update the browser tests that now expect no disclaimer). Other pages still show their disclaimer.

Please reply **yes** (keep it removed) or **no** (put it back).
