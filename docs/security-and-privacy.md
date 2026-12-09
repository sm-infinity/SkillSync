# Security and privacy

## Credentials and service boundaries

Keep environment files out of version control and store hosted secrets in the platform secret manager. Only browser-safe configuration may use `NEXT_PUBLIC_` variables. The API owns database and object-store credentials. The document processor receives a short-lived signed file URL and an internal service secret; it does not receive database or storage credentials. Keep it private to the worker network.

Use HTTPS for hosted services, private buckets, least-privilege storage credentials, and high-entropy internal service secrets. Set `TRUST_PROXY_HOPS` only to the known proxy count. Configure exact allowed web origins for Clerk and storage CORS. Rotate exposed or expired credentials through their provider.

## Candidate data

Candidate records are associated with an internal user ID resolved from a verified Clerk session. Domain services scope owned records to that ID. Resume uploads are private; browser access is mediated by short-lived signed URLs. Uploaded files are checked for declared metadata and file signature, and extraction has size and page limits.

Resume profile extraction, resume quality feedback, roadmap generation, and interview spoken transcript storage have separate consent flows. Profile extraction suggestions do not change the profile until the candidate confirms them. Voice transcripts are forwarded only after explicit session-level opt-in; raw interview audio is not stored by SkillSync. LiveKit recording must remain disabled unless any recording and its retention are separately disclosed and consented.

AI requests may send the specific feature inputs described by the UI and consent record to the configured provider. Choose providers and retention settings appropriate to the data and deployment. API logs exclude request bodies, query strings, resume text, and signed URLs; avoid adding personal data to logs or issue reports.

## User controls and retention

Candidates can withdraw applicable AI consent, delete interview history, export account data, and request account deletion. Account deletion is a permanent authenticated action requiring the exact confirmation value. Resume binaries require their own object-store backup and recovery plan; database backups alone do not preserve them. See the [operations guide](operations.md) for recovery details and the [API guide](../apps/api/README.md) for endpoint behavior.

This document describes implemented application controls, not a certification or legal determination. Review provider terms, applicable privacy obligations, and deployment-specific retention before offering the service to users.
