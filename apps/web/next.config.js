/** @type {import('next').NextConfig} */
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig = {};

export default withSentryConfig(nextConfig, { silent: true });
