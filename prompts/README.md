# AI Chat History & Prompts

This directory preserves the unedited AI conversations used during planning, implementation, testing, debugging, and documentation of the Event Ticket Booking System.

## Included Files

- `assessment_prompt.md`: Verbatim copy of the original assessment specification prompt.
- `antigravity_session.jsonl`: Raw Antigravity conversation transcript in `.jsonl` format with credentials (`JWT_SECRET`, `ADMIN_PASSWORD`, `DATABASE_URL`) and local user/project file paths redacted (`[REDACTED_CREDENTIAL]`, `<USER_HOME>`, `<PROJECT_ROOT>`).

## Notes Before Submission

- If you also used external AI sessions (e.g., ChatGPT or Claude) prior to starting this repository, add their complete, unedited exports to this directory as well (redacting only credentials and personal information).
- Because `antigravity_session.jsonl` is captured before the final turn completes, any messages exchanged after that export commit are not included unless re-exported.
