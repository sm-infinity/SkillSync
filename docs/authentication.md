# Authentication and authorization

SkillSync uses Clerk for candidate sign-in. The web app obtains a Clerk session token and sends it as a bearer token to the Express API. The API verifies the token, synchronizes the Clerk identity to an internal `User` record, and passes that internal ID into domain services. Candidate-owned queries scope reads and writes by that ID.

Configure the same Clerk application in the web and API:

- Web: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`.
- API: `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and `CLERK_AUTHORIZED_PARTIES`.
- Add each deployed web origin to the Clerk application's allowed origins and the API authorized parties.

The publishable key is intended for browser use. The Clerk secret key is server-only. Do not use a Clerk secret key as a web environment variable. Internal service calls use separate high-entropy shared secrets and are not authenticated as candidate requests.

Account deletion is explicit and permanent. The authenticated candidate calls `DELETE /api/v1/privacy/account` with `{ "confirmation": "DELETE" }`; the service attempts to remove account data, resume objects and the Clerk identity. Privacy export is available at `GET /api/v1/privacy/export`. See the [API guide](../apps/api/README.md) for endpoints and failure behavior.
