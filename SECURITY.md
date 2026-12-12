# Security baseline

- Never place API keys, service-role keys, passwords, OTPs or private tokens in source code or chat.
- Store secrets only in the hosting provider's encrypted environment-variable settings.
- Use HTTPS in production and secure, HttpOnly, SameSite cookies for session tokens where applicable.
- Enforce authorization on the server for every private data operation; hiding a UI control is not access control.
- Collect only necessary personal information. Do not collect age or phone number without a clear product requirement.
- Apply rate limits, input validation and abuse protection to authentication and AI endpoints.
- Do not log passwords, OTPs, access tokens or unnecessary personal data.
- Review database access policies before launch and test both allowed and denied access.
- Treat AI summaries and claim checks as assistance, not proof. Preserve original sources and correction history.
- Report suspected vulnerabilities privately to the project maintainers.
