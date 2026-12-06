# SkillSync LiveKit interview agent

This is the LiveKit Agents worker used for voice practice. It uses LiveKit Inference with Gemini 3.8 Live. The model ID and `RealtimeModel` API are verified against the current LiveKit docs. The worker receives only the interview questions and session configuration needed for the current session; written answers are saved separately by the SkillSync API.

## Run locally

1. Copy `apps/agent/.env.example` to `apps/agent/.env` and copy only the four LiveKit settings from `apps/api/.env`. The agent worker must not receive the API's database, storage, Clerk, or LLM provider credentials. The API and agent use the same `LIVEKIT_AGENT_NAME` (`skillsync-interviewer` by default).
2. Use Node.js 24 or newer, as required by the current LiveKit Agents SDK.
3. Start PostgreSQL, Redis, and the API, then start this worker from the repository root:

   ```sh
   bun run --filter @skillsync/agent dev
   ```

4. Create and start a practice session in the web app, then choose **Join voice interview**.

The written answers saved in the interview page are used to generate the persistent feedback report. In Docker Compose, use `docker compose --profile voice-interviews up -d --build livekit-agent` after creating `apps/agent/.env`. The LiveKit Cloud project's session recording setting must match the consent copy shown in the interview UI; consult the API README for current privacy configuration before enabling observability recording.
