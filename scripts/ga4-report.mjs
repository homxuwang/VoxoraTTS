#!/usr/bin/env node
/**
 * Read-only Google Analytics 4 (GA4) Data API reporting script.
 *
 * Usage:
 *   GA4_SERVICE_ACCOUNT_JSON='{"client_email":...,"private_key":...}' \
 *   GA4_PROPERTY_ID=570926548 \
 *   npm run analytics:report -- --days=30
 *
 * Never commits or prints any secret credentials.
 */

import crypto from "node:crypto";
import fs from "node:fs";

const args = process.argv.slice(2);
const daysArg = args.find((a) => a.startsWith("--days="));
const days = Math.max(1, Math.min(365, Number(daysArg?.split("=")[1]) || 30));
const formatArg = args.find((a) => a.startsWith("--format="));
const outputFormat = formatArg?.split("=")[1] === "json" ? "json" : "text";
const PROPERTY_ID = (process.env.GA4_PROPERTY_ID || "570926548").trim();

function loadServiceAccount() {
  const rawJson = process.env.GA4_SERVICE_ACCOUNT_JSON?.trim();
  const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();

  if (rawJson) {
    return JSON.parse(rawJson);
  }
  if (keyFile && fs.existsSync(keyFile)) {
    return JSON.parse(fs.readFileSync(keyFile, "utf8"));
  }
  throw new Error(
    "Missing GA4_SERVICE_ACCOUNT_JSON (or GOOGLE_APPLICATION_CREDENTIALS) environment variable."
  );
}

function base64url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getAccessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/analytics.readonly",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );
  const unsigned = `${header}.${claim}`;
  const sign = crypto.createSign("RSA-SHA256");
  sign.update(unsigned);
  const signature = sign
    .sign(sa.private_key, "base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`OAuth token error (${res.status}): ${JSON.stringify(data)}`);
  }
  return data.access_token;
}

async function runReport(token, body) {
  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${PROPERTY_ID}:runReport`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`GA4 Data API error (${res.status}): ${JSON.stringify(data)}`);
  }
  return data;
}

function printTable(report, title) {
  console.log(`\n=== ${title} (rows: ${report.rowCount || 0}) ===`);
  if (!report.rows || report.rows.length === 0) {
    console.log("(no data)");
    return;
  }
  const dims = (report.dimensionHeaders || []).map((h) => h.name);
  const mets = (report.metricHeaders || []).map((h) => h.name);
  console.log([...dims, ...mets].join(" | "));
  for (const row of report.rows) {
    const dv = (row.dimensionValues || []).map((v) => v.value);
    const mv = (row.metricValues || []).map((v) => {
      const n = Number(v.value);
      return Number.isFinite(n) && v.value.includes(".") ? n.toFixed(3) : v.value;
    });
    console.log([...dv, ...mv].join(" | "));
  }
}

async function main() {
  const sa = loadServiceAccount();
  const token = await getAccessToken(sa);
  const dateRanges = [{ startDate: `${days}daysAgo`, endDate: "today" }];

  if (outputFormat !== "json") {
    console.log(`GA4 Property ${PROPERTY_ID} · Last ${days} Days`);
  }

  const [overview, newVsRet, daily, channels, landing, countries, events] =
    await Promise.all([
      runReport(token, {
        dateRanges,
        metrics: [
          { name: "activeUsers" },
          { name: "newUsers" },
          { name: "sessions" },
          { name: "engagedSessions" },
          { name: "engagementRate" },
          { name: "bounceRate" },
          { name: "screenPageViews" },
          { name: "averageSessionDuration" },
        ],
      }),
      runReport(token, {
        dateRanges,
        dimensions: [{ name: "newVsReturning" }],
        metrics: [
          { name: "activeUsers" },
          { name: "sessions" },
          { name: "engagementRate" },
          { name: "averageSessionDuration" },
        ],
      }),
      runReport(token, {
        dateRanges: [{ startDate: `${Math.min(days, 14)}daysAgo`, endDate: "today" }],
        dimensions: [{ name: "date" }],
        metrics: [
          { name: "activeUsers" },
          { name: "newUsers" },
          { name: "sessions" },
          { name: "engagedSessions" },
          { name: "screenPageViews" },
        ],
        orderBys: [{ dimension: { dimensionName: "date" } }],
      }),
      runReport(token, {
        dateRanges,
        dimensions: [
          { name: "sessionDefaultChannelGroup" },
          { name: "sessionSourceMedium" },
        ],
        metrics: [
          { name: "sessions" },
          { name: "activeUsers" },
          { name: "engagementRate" },
          { name: "averageSessionDuration" },
          { name: "screenPageViews" },
        ],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: 20,
      }),
      runReport(token, {
        dateRanges,
        dimensions: [{ name: "landingPagePlusQueryString" }],
        metrics: [
          { name: "sessions" },
          { name: "activeUsers" },
          { name: "engagementRate" },
          { name: "bounceRate" },
          { name: "averageSessionDuration" },
        ],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: 20,
      }),
      runReport(token, {
        dateRanges,
        dimensions: [{ name: "country" }, { name: "language" }],
        metrics: [
          { name: "activeUsers" },
          { name: "sessions" },
          { name: "engagementRate" },
          { name: "averageSessionDuration" },
        ],
        orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
        limit: 15,
      }),
      runReport(token, {
        dateRanges,
        dimensions: [{ name: "eventName" }],
        metrics: [{ name: "eventCount" }, { name: "totalUsers" }],
        orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
        limit: 30,
      }),
    ]);

  if (outputFormat === "json") {
    console.log(
      JSON.stringify({
        propertyId: PROPERTY_ID,
        days,
        generatedAt: new Date().toISOString(),
        overview,
        newVsRet,
        daily,
        channels,
        landing,
        countries,
        events,
      })
    );
    return;
  }

  printTable(overview, `${days}-Day Overview`);
  printTable(newVsRet, "New vs Returning Users");
  printTable(daily, "Daily Trend");
  printTable(channels, "Acquisition Channels & Source/Medium");
  printTable(landing, "Top Landing Pages");
  printTable(countries, "Top Countries & Languages");
  printTable(events, "Events & Funnel Conversions");
}

main().catch((err) => {
  console.error("[ga4-report]", err.message);
  process.exit(1);
});
