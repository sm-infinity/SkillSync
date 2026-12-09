# SkillSync LiveKit interview agent

This is the LiveKit Agents worker used for voice practice. It uses LiveKit Inference with Gemini 3.8 Live. The model ID and `RealtimeModel` API are verified against the current LiveKit docs. The worker receives only the interview questions and session configuration needed for the current session. It forwards finalized conversation text to the API only when the candidate gave separate voice transcript consent for that session.

## Run locally

1. Copy `apps/agent/.env.example` to `apps/agent/.env`. Set the four LiveKit values, `SKILLSYNC_API_URL`, and the same `INTERVIEW_AGENT_CALLBACK_SECRET` configured in `apps/api/.env`. The agent worker must not receive the API's database, storage, Clerk, or LLM provider credentials. The API and agent use the same `LIVEKIT_AGENT_NAME` (`skillsync-interviewer` by default).
2. Use Node.js 24 or newer, as required by the current LiveKit Agents SDK.
3. Start PostgreSQL, Redis, and the API, then start this worker from the repository root:

   ```sh
   bun run --filter @skillsync/agent dev
   ```

4. Create and start a practice session in the web app, then choose **Join voice interview**.

Written answers and consented spoken answers are saved in the interview history and used to generate the persistent feedback report. Without the separate opt-in, the agent does not forward transcripts to SkillSync. In Docker Compose, use `docker compose --profile voice-interviews up -d --build livekit-agent` after creating `apps/agent/.env`. Keep LiveKit room recording disabled unless the consent experience is updated to disclose it separately.
