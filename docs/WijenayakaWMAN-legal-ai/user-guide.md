# Nova Legal: user guide

Nova Legal helps you see what your business may need to do, keep proof of it, and ask questions about published legal sources. It gives general guidance, not legal advice. All content in this version is fictional demo data.

The menu shows only the areas your role allows.

## Try the demo
Needs Docker Desktop, running. In PowerShell:

```powershell
cd C:\Users\TUF\Asara\legal-backend
docker compose -f docker-compose.demo.yml up --build -d --wait
```

Open `http://localhost:3200/legal`. The first start takes several minutes while it downloads and builds. Choose who you are under **Demo sign-in** at the top: there are no passwords, and it is not real security.

- Stop it: `docker compose -f docker-compose.demo.yml down`
- Start again from clean demo data: add `-v` to `down` (this deletes what you entered in the demo).

The sample sources and templates have no real files, so downloading them says so. Files you upload yourself can be downloaded.

## Business owners

The business shown at the top of the sidebar is the one you are working on. Switching it changes everything you see.

| Area | What you can do |
|---|---|
| Overview | See progress, what is outstanding and what is due |
| Checklist | See each requirement, why it applies, and the law it cites |
| Evidence | Upload files (PDF, JPG, PNG or DOCX, up to 10 MB), and say what each one proves |
| Action plan | Keep a list of tasks, and export it as a PDF through your browser's print window |
| Deadlines | See legal dates and add your own; set in-app reminders |
| Knowledge base | Read and search published sources, and download templates |
| Assistant | Ask legal questions |

### Completing a requirement
- If it needs no evidence, open it and choose **Confirm complete**. You are confirming it yourself.
- If evidence review is **off**, you confirm the others yourself as well.
- If evidence review is **on**, upload a file for each required item, then **Submit for review**. The requirement is completed when a reviewer has accepted them all.
- Uploading or saving a file never completes anything by itself.

A **Guidance updated** label means the cited wording or the evidence asked for has changed. Read the requirement again.

### Using the assistant
- It answers only from published sources, with numbered links to the exact passage.
- **Not available** means the published sources do not answer your question.
- Facts labelled **From your records** come from your checklist.
- **Report an issue** sends a wrong answer to the content curator, without your business's name.
- Answers show no disclaimer line. They are still general guidance, not legal advice: check the cited source before you act.
- Say hello or thank you and it replies straight away, without searching.
- The **⋯** button beside a conversation pins, renames, archives or deletes it. **Delete cannot be undone** and also removes any report on its answers.

### Settings
**Settings** at the bottom of the menu is saved in your browser only:
- **Appearance:** Light, Dark, or System (follows your device).
- **Text size:** Normal or Large.
- **Reduce motion:** turns off movement and fading.
- **Notifications:** a preview. The choice is saved but changes nothing yet.
- **Account:** shows the demo person and role. Real sign-in comes later.

Dashboard, Tasks, the other team pages and Log out do nothing yet.

## Content curators
The official file must be a PDF. Each new version needs its own.

1. **Sources → New source:** enter the details and upload the official PDF.
2. Open the version, add parts and sections, and **Save structure**.
3. Add requirements: what to do, who it applies to, what evidence proves it and which section says so.
4. **Submit for review.** The version locks. **Withdraw** it if no reviewer has started.
5. A returned version shows the reviewer's comment. Fix it and submit again.
6. To change a published source, use **Versions → New version**. Owners see the old text until the new one is published.

Templates are created and submitted under **Templates**. Reported answers are under **Reports**.

## Reviewers
- **Legal review → Sources:** open a submitted version, compare it, then **Approve** or **Return** with a comment. **Publish** an approved version.
- **Archive** removes a published source or template from owners. A reason is required. Nothing is deleted.
- **Audit log:** who did what and when.
- You cannot review anything you submitted yourself.

## Compliance reviewers
- **Legal review → Evidence** (when review is on): open submitted evidence, then **Accept** or **Return** with a comment. Every time you open one, it is logged.
