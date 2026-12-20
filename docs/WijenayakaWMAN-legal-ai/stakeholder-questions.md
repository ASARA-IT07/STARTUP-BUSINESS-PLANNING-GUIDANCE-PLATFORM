# Legal module: proposed changes that need your approval

**To:** Ms. Pirapaharan A. Adshayani (Academic Supervisor), Mr. Akhila Wijesundara (Nova Solutions)
**From:** Akila (Legal Documentation & Compliance and AI Legal Assistant)
**Date:** 19 December 2026

BRD section 6.6 says that changes to the agreed scope must be approved before they are implemented. I propose the changes below. Please reply **yes** or **no** to each.

## Most urgent: private evidence

**1. Evidence upload and review.** Business owners upload documents as proof that a requirement is met. A separate "Compliance Reviewer" sees a document only after the owner submits it, every view is logged, and the reviewer accepts or returns it.

This conflicts with **BR-37** and **BRL-03** (private information is accessible only to its owner) and with success criterion **SC-07**. It also adds a role that is not listed in **NFR-08**.

**If not approved:** owners can still upload and keep evidence privately, but there is no submission or review, and owners confirm requirements themselves.

I need this answer before I build the evidence pages.

## Other changes

| # | Proposed change | Effect on SRS / BRD | Approve? |
|---|---|---|---|
| 2 | Legal sources, requirements and templates are published only after a second person (a Reviewer) approves them. Nobody approves their own work. | Adds an approval step to REQ-ASST-6 and BR-33 | |
| 3 | A requirement that needs evidence is completed only when the evidence is accepted. Others are confirmed by the owner. | Changes REQ-LEG-2. Depends on item 1 | |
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
