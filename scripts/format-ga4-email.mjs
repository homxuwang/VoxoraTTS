#!/usr/bin/env node
/**
 * Formats raw GA4 Data API JSON reports (produced by `ga4-report.mjs --format=json`)
 * into a human-readable Chinese HTML + plain-text weekly report email.
 */

import fs from "node:fs";

const CHANNEL_LABELS = {
  "Organic Search": "搜索引擎自然流量",
  Direct: "直接访问 / 收藏夹",
  Referral: "其他网站引荐",
  "Organic Social": "社交媒体",
  "Paid Search": "付费搜索",
  Email: "邮件来源",
  Unassigned: "未归类来源",
  "AI Assistant": "AI 助手引荐",
};

const COUNTRY_LABELS = {
  "United States": "美国",
  "South Korea": "韩国",
  China: "中国",
  Japan: "日本",
  Taiwan: "中国台湾",
  "Hong Kong": "中国香港",
  Singapore: "新加坡",
  "United Kingdom": "英国",
  Canada: "加拿大",
  Germany: "德国",
  France: "法国",
  Australia: "澳大利亚",
  India: "印度",
  Russia: "俄罗斯",
  Vietnam: "越南",
  Thailand: "泰国",
  Indonesia: "印度尼西亚",
  Malaysia: "马来西亚",
  Brazil: "巴西",
  Netherlands: "荷兰",
  Spain: "西班牙",
  Italy: "意大利",
  "(not set)": "未知地区",
};

const CORE_EVENTS = [
  { name: "voice_preview", label: "试听音色", hint: "用户主动听声音" },
  { name: "seo_cta_click", label: "点击去工作台", hint: "从博客/音色页跳转使用" },
  { name: "tts_generate_start", label: "点击开始生成", hint: "发起语音合成" },
  { name: "tts_generate_success", label: "成功生成语音", hint: "核心成功指标" },
  { name: "audio_download", label: "下载音频", hint: "生成后实际拿走结果" },
  { name: "tts_auth_gate", label: "遇到登录提示", hint: "未登录使用云端模型被拦" },
  { name: "auth_modal_switch_local", label: "转用免登录本地模型", hint: "被拦后成功救回" },
  { name: "auth_oauth_start", label: "点击 Google/GitHub 登录", hint: "注册/登录意向" },
  { name: "begin_checkout", label: "点击购买套餐", hint: "付费转化意向" },
  { name: "feedback_submit", label: "提交使用反馈", hint: "主动留反馈" },
  { name: "tts_generate_error", label: "生成出错", hint: "需重点关注排查" },
];

const SYSTEM_EVENT_LABELS = {
  page_view: "浏览页面",
  session_start: "开始访问",
  first_visit: "首次到访",
  user_engagement: "有效停留互动",
  scroll: "滚动页面到底",
  click: "点击外链",
  form_start: "开始填写表单",
  file_download: "下载文件",
};

function parseArgs(argv) {
  const out = {};
  for (const arg of argv) {
    const idx = arg.indexOf("=");
    if (arg.startsWith("--") && idx > 2) {
      out[arg.slice(2, idx)] = arg.slice(idx + 1);
    }
  }
  return out;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function toNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function fmtInt(v) {
  return Math.round(toNum(v)).toLocaleString("zh-CN");
}

function fmtPct(v) {
  const n = toNum(v) * 100;
  return `${n.toFixed(1)}%`;
}

function fmtDuration(seconds) {
  const s = Math.max(0, Math.round(toNum(seconds)));
  if (s < 60) return `${s} 秒`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem === 0 ? `${m} 分钟` : `${m} 分 ${rem} 秒`;
}

function fmtGaDate(yyyymmdd) {
  const s = String(yyyymmdd || "");
  if (s.length !== 8) return s;
  return `${Number(s.slice(4, 6))}月${Number(s.slice(6, 8))}日`;
}

function parseOverview(report) {
  const row = report?.rows?.[0];
  if (!row) {
    return {
      activeUsers: 0,
      newUsers: 0,
      sessions: 0,
      engagedSessions: 0,
      engagementRate: 0,
      bounceRate: 0,
      screenPageViews: 0,
      averageSessionDuration: 0,
    };
  }
  const vals = (row.metricValues || []).map((m) => toNum(m.value));
  return {
    activeUsers: vals[0] || 0,
    newUsers: vals[1] || 0,
    sessions: vals[2] || 0,
    engagedSessions: vals[3] || 0,
    engagementRate: vals[4] || 0,
    bounceRate: vals[5] || 0,
    screenPageViews: vals[6] || 0,
    averageSessionDuration: vals[7] || 0,
  };
}

function mapRows(report) {
  const dims = (report?.dimensionHeaders || []).map((h) => h.name);
  const mets = (report?.metricHeaders || []).map((h) => h.name);
  return (report?.rows || []).map((row) => {
    const obj = {};
    dims.forEach((d, i) => {
      obj[d] = row.dimensionValues?.[i]?.value ?? "";
    });
    mets.forEach((m, i) => {
      obj[m] = toNum(row.metricValues?.[i]?.value);
    });
    return obj;
  });
}

function buildInsights(primary, monthly, channels, landing, newVsRet, eventMap) {
  const insights = [];
  if (primary.sessions <= 0) {
    return ["本周期暂无有效访问数据，请确认站点 GA4 代码正常上报。"];
  }

  // 1. 流量体量与日均对比
  const dailyAvg7 = primary.activeUsers / Math.max(1, primary.days);
  const dailyAvg30 = monthly.activeUsers / Math.max(1, monthly.days);
  let trendNote = "";
  if (dailyAvg30 > 0) {
    const diffPct = ((dailyAvg7 - dailyAvg30) / dailyAvg30) * 100;
    if (diffPct >= 10) {
      trendNote = `，比近 30 天日均高出 ${diffPct.toFixed(0)}% 📈`;
    } else if (diffPct <= -10) {
      trendNote = `，比近 30 天日均下降 ${Math.abs(diffPct).toFixed(0)}% 📉`;
    } else {
      trendNote = `，与近 30 天日均基本持平`;
    }
  }
  insights.push(
    `最近 ${primary.days} 天共有 <strong>${fmtInt(primary.activeUsers)} 位访客</strong>（日均 ${dailyAvg7.toFixed(1)} 人）${trendNote}。`
  );

  // 2. 最大流量来源
  if (channels.length > 0) {
    const top = channels[0];
    const chName = CHANNEL_LABELS[top.sessionDefaultChannelGroup] || top.sessionDefaultChannelGroup;
    const share = (top.sessions / primary.sessions) * 100;
    insights.push(
      `最大流量来源是 <strong>${escapeHtml(chName)}</strong>（${escapeHtml(top.sessionSourceMedium)}），占总访问的 <strong>${share.toFixed(0)}%</strong>。`
    );
  }

  // 3. 新老访客对比
  const returning = newVsRet.find((r) => r.newVsReturning === "returning");
  const newRow = newVsRet.find((r) => r.newVsReturning === "new");
  if (returning && returning.activeUsers > 0) {
    const retShare = (returning.sessions / primary.sessions) * 100;
    insights.push(
      `老访客回访占总访问的 <strong>${retShare.toFixed(0)}%</strong>（${fmtInt(returning.activeUsers)} 人，平均停留 ${fmtDuration(returning.averageSessionDuration)}）${
        newRow ? `；新访客平均停留 ${fmtDuration(newRow.averageSessionDuration)}` : ""
      }。`
    );
  }

  // 4. 最受欢迎的入口页
  if (landing.length > 0) {
    const topPage = landing[0];
    const path = topPage.landingPagePlusQueryString || "/";
    insights.push(
      `进站最多的页面是 <strong>${escapeHtml(path)}</strong>（${fmtInt(topPage.sessions)} 次访问，有效停留率 ${fmtPct(topPage.engagementRate)}）。`
    );
  }

  // 5. 核心转化卡点或亮点
  const previews = eventMap.get("voice_preview")?.eventCount || 0;
  const starts = eventMap.get("tts_generate_start")?.eventCount || 0;
  const successes = eventMap.get("tts_generate_success")?.eventCount || 0;
  const authGates = eventMap.get("tts_auth_gate")?.eventCount || 0;
  const switchedLocal = eventMap.get("auth_modal_switch_local")?.eventCount || 0;
  const errors = eventMap.get("tts_generate_error")?.eventCount || 0;

  if (previews + starts + successes > 0) {
    const parts = [];
    if (previews > 0) parts.push(`试听 ${fmtInt(previews)} 次`);
    if (starts > 0) parts.push(`发起生成 ${fmtInt(starts)} 次`);
    if (successes > 0) parts.push(`成功生成 ${fmtInt(successes)} 次`);
    if (authGates > 0) {
      parts.push(`触发登录提示 ${fmtInt(authGates)} 次（其中 ${fmtInt(switchedLocal)} 次转用免登录本地模型）`);
    }
    if (errors > 0) parts.push(`出现生成报错 ${fmtInt(errors)} 次，建议去后台报错列表看一眼`);
    insights.push(`业务动作亮点：${parts.join("，")}。`);
  } else {
    insights.push(
      `提示：本周期未采集到自定义业务事件（如试听/生成），通常是刚上线埋点或 GTM 还未转发，下周继续观察。`
    );
  }

  return insights;
}

function buildHtmlReport({ primaryData, monthlyData, reportDate }) {
  const days = primaryData.days || 7;
  const monthlyDays = monthlyData.days || 30;
  const p = { ...parseOverview(primaryData.overview), days };
  const m = { ...parseOverview(monthlyData.overview), days: monthlyDays };

  const newVsRet = mapRows(primaryData.newVsRet);
  const daily = mapRows(primaryData.daily);
  const channels = mapRows(primaryData.channels);
  const landing = mapRows(primaryData.landing).slice(0, 10);
  const countries = mapRows(primaryData.countries).slice(0, 10);
  const events = mapRows(primaryData.events);

  const eventMap = new Map(events.map((e) => [e.eventName, e]));
  const insights = buildInsights(p, m, channels, landing, newVsRet, eventMap);

  const avgPagesPerSession = p.sessions > 0 ? (p.screenPageViews / p.sessions).toFixed(1) : "0.0";
  const newUserPct = p.activeUsers > 0 ? ((p.newUsers / p.activeUsers) * 100).toFixed(0) : "0";
  const maxDailySessions = Math.max(1, ...daily.map((d) => d.sessions || 0));

  const coreEventRows = CORE_EVENTS.map((cfg) => {
    const row = eventMap.get(cfg.name);
    return {
      ...cfg,
      count: row?.eventCount || 0,
      users: row?.totalUsers || 0,
    };
  });
  const activeCoreEvents = coreEventRows.filter((e) => e.count > 0);
  const sysEvents = events.filter((e) => SYSTEM_EVENT_LABELS[e.eventName]);

  const channelTotalSessions = Math.max(
    1,
    channels.reduce((acc, c) => acc + c.sessions, 0)
  );

  // Aggregate countries (since GA4 query splits by country + language)
  const countryAggMap = new Map();
  for (const row of mapRows(primaryData.countries)) {
    const key = row.country || "(not set)";
    const cur = countryAggMap.get(key) || { country: key, users: 0, sessions: 0, weightedEng: 0 };
    cur.users += row.activeUsers;
    cur.sessions += row.sessions;
    cur.weightedEng += row.engagementRate * row.sessions;
    countryAggMap.set(key, cur);
  }
  const topCountries = [...countryAggMap.values()]
    .sort((a, b) => b.users - a.users)
    .slice(0, 10);

  const subject = `[VoxoraTTS 周报] 近 ${days} 天 ${fmtInt(p.activeUsers)} 位访客 · 有效停留率 ${fmtPct(p.engagementRate)} (${reportDate})`;

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<body style="margin:0;padding:0;background:#f4f6f5;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei','Segoe UI',Roboto,sans-serif;color:#14201e;">
  <div style="max-width:720px;margin:0 auto;padding:24px 16px;">
    <!-- Header -->
    <div style="background:#0f766e;color:#ffffff;border-radius:14px 14px 0 0;padding:22px 24px;">
      <div style="font-size:12px;opacity:0.85;letter-spacing:0.06em;">VOXORATTS 每周数据简报 · ${escapeHtml(reportDate)}</div>
      <h1 style="margin:6px 0 4px;font-size:22px;font-weight:700;">最近 ${days} 天网站表现一览</h1>
      <div style="font-size:13px;opacity:0.9;">已帮你把英文后台指标翻译成白话，花 1 分钟就能看完重点。</div>
    </div>

    <div style="background:#ffffff;border:1px solid #e1e6e3;border-top:none;border-radius:0 0 14px 14px;padding:22px 24px;">
      <!-- 1. KPI Cards -->
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:8px 0;margin:0 -8px 18px;">
        <tr>
          <td width="25%" style="background:#f6faf9;border:1px solid #dbe9e6;border-radius:10px;padding:12px;vertical-align:top;">
            <div style="font-size:11px;color:#55615e;">独立访客</div>
            <div style="font-size:22px;font-weight:700;color:#0f766e;margin:4px 0 2px;">${fmtInt(p.activeUsers)} 人</div>
            <div style="font-size:11px;color:#6c7a76;">新访客占 ${newUserPct}%</div>
          </td>
          <td width="25%" style="background:#f6faf9;border:1px solid #dbe9e6;border-radius:10px;padding:12px;vertical-align:top;">
            <div style="font-size:11px;color:#55615e;">总访问次数</div>
            <div style="font-size:22px;font-weight:700;color:#0e1413;margin:4px 0 2px;">${fmtInt(p.sessions)} 次</div>
            <div style="font-size:11px;color:#6c7a76;">平均看 ${avgPagesPerSession} 页/次</div>
          </td>
          <td width="25%" style="background:#f6faf9;border:1px solid #dbe9e6;border-radius:10px;padding:12px;vertical-align:top;">
            <div style="font-size:11px;color:#55615e;">有效停留率</div>
            <div style="font-size:22px;font-weight:700;color:#0e1413;margin:4px 0 2px;">${fmtPct(p.engagementRate)}</div>
            <div style="font-size:11px;color:#6c7a76;">跳出率 ${fmtPct(p.bounceRate)}</div>
          </td>
          <td width="25%" style="background:#f6faf9;border:1px solid #dbe9e6;border-radius:10px;padding:12px;vertical-align:top;">
            <div style="font-size:11px;color:#55615e;">平均停留时长</div>
            <div style="font-size:20px;font-weight:700;color:#0e1413;margin:6px 0 2px;">${fmtDuration(p.averageSessionDuration)}</div>
            <div style="font-size:11px;color:#6c7a76;">总浏览 ${fmtInt(p.screenPageViews)} 页</div>
          </td>
        </tr>
      </table>

      <!-- 2. Plain-language Takeaways -->
      <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:14px 16px;margin-bottom:22px;">
        <div style="font-size:14px;font-weight:700;color:#92400e;margin-bottom:8px;">💡 本周重点解读</div>
        <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.75;color:#451a03;">
          ${insights.map((line) => `<li>${line}</li>`).join("")}
        </ul>
      </div>

      <!-- 3. Core Business Events -->
      <h2 style="font-size:15px;margin:22px 0 8px;color:#0e1413;border-left:3px solid #0f766e;padding-left:8px;">一、用户核心动作（大家进站后干了什么）</h2>
      ${
        activeCoreEvents.length > 0
          ? `<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:12.5px;">
              <thead>
                <tr style="background:#f4f7f5;color:#4a5854;text-align:left;">
                  <th style="padding:8px 10px;border-bottom:1px solid #e1e6e3;">用户动作</th>
                  <th style="padding:8px 10px;border-bottom:1px solid #e1e6e3;">说明</th>
                  <th style="padding:8px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">触发次数</th>
                  <th style="padding:8px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">人数</th>
                </tr>
              </thead>
              <tbody>
                ${activeCoreEvents
                  .map(
                    (e) => `<tr>
                      <td style="padding:8px 10px;border-bottom:1px solid #eef1ef;font-weight:600;color:${
                        e.name === "tts_generate_error" ? "#b91c1c" : "#0e1413"
                      };">${escapeHtml(e.label)}</td>
                      <td style="padding:8px 10px;border-bottom:1px solid #eef1ef;color:#667571;">${escapeHtml(e.hint)}</td>
                      <td style="padding:8px 10px;border-bottom:1px solid #eef1ef;text-align:right;font-weight:600;">${fmtInt(e.count)} 次</td>
                      <td style="padding:8px 10px;border-bottom:1px solid #eef1ef;text-align:right;color:#55615e;">${fmtInt(e.users)} 人</td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>`
          : `<div style="background:#f8faf9;border:1px solid #e1e6e3;border-radius:8px;padding:12px;font-size:12.5px;color:#55615e;">本周期暂未收到试听、生成、下载等核心业务事件（可能处于埋点刚生效阶段）。</div>`
      }
      ${
        sysEvents.length > 0
          ? `<div style="margin-top:8px;font-size:11.5px;color:#73827e;">基础系统事件参考：${sysEvents
              .map((e) => `${SYSTEM_EVENT_LABELS[e.eventName]} ${fmtInt(e.eventCount)} 次`)
              .join(" · ")}</div>`
          : ""
      }

      <!-- 4. Daily Trend -->
      <h2 style="font-size:15px;margin:24px 0 8px;color:#0e1413;border-left:3px solid #0f766e;padding-left:8px;">二、最近每天的访问变化</h2>
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:12.5px;">
        <thead>
          <tr style="background:#f4f7f5;color:#4a5854;text-align:left;">
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;">日期</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;width:45%;">访问热度</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">访客</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">访问次数</th>
          </tr>
        </thead>
        <tbody>
          ${daily
            .map((d) => {
              const barPct = Math.max(4, Math.round((d.sessions / maxDailySessions) * 100));
              return `<tr>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;">${fmtGaDate(d.date)}</td>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;">
                  <div style="background:#e6f2f0;border-radius:4px;height:10px;width:100%;">
                    <div style="background:#0f766e;border-radius:4px;height:10px;width:${barPct}%;"></div>
                  </div>
                </td>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;">${fmtInt(d.activeUsers)} 人</td>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;font-weight:600;">${fmtInt(d.sessions)} 次</td>
              </tr>`;
            })
            .join("")}
        </tbody>
      </table>

      <!-- 5. Acquisition Channels -->
      <h2 style="font-size:15px;margin:24px 0 8px;color:#0e1413;border-left:3px solid #0f766e;padding-left:8px;">三、流量从哪来（来源渠道）</h2>
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:12.5px;">
        <thead>
          <tr style="background:#f4f7f5;color:#4a5854;text-align:left;">
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;">渠道 / 来源</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">访问次数</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">占比</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">有效停留率</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">平均停留</th>
          </tr>
        </thead>
        <tbody>
          ${channels
            .slice(0, 10)
            .map((c) => {
              const ch = CHANNEL_LABELS[c.sessionDefaultChannelGroup] || c.sessionDefaultChannelGroup;
              const pct = ((c.sessions / channelTotalSessions) * 100).toFixed(1);
              return `<tr>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;">
                  <strong>${escapeHtml(ch)}</strong>
                  <div style="font-size:11px;color:#73827e;">${escapeHtml(c.sessionSourceMedium)}</div>
                </td>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;font-weight:600;">${fmtInt(c.sessions)}</td>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;">${pct}%</td>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;">${fmtPct(c.engagementRate)}</td>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;">${fmtDuration(c.averageSessionDuration)}</td>
              </tr>`;
            })
            .join("")}
        </tbody>
      </table>

      <!-- 6. Top Landing Pages -->
      <h2 style="font-size:15px;margin:24px 0 8px;color:#0e1413;border-left:3px solid #0f766e;padding-left:8px;">四、最受欢迎的入口页面 Top 10</h2>
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:12.5px;">
        <thead>
          <tr style="background:#f4f7f5;color:#4a5854;text-align:left;">
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;">页面路径</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">访问</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">跳出率</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">停留时长</th>
          </tr>
        </thead>
        <tbody>
          ${landing
            .map((l) => {
              const highBounce = l.sessions >= 3 && l.bounceRate >= 0.7;
              return `<tr>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;word-break:break-all;">${escapeHtml(l.landingPagePlusQueryString || "/")}</td>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;font-weight:600;">${fmtInt(l.sessions)}</td>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;color:${highBounce ? "#b91c1c" : "#14201e"};">${fmtPct(l.bounceRate)}${highBounce ? " ⚠" : ""}</td>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;">${fmtDuration(l.averageSessionDuration)}</td>
              </tr>`;
            })
            .join("")}
        </tbody>
      </table>

      <!-- 7. Countries -->
      <h2 style="font-size:15px;margin:24px 0 8px;color:#0e1413;border-left:3px solid #0f766e;padding-left:8px;">五、访客来自哪些国家/地区 Top 10</h2>
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:12.5px;">
        <thead>
          <tr style="background:#f4f7f5;color:#4a5854;text-align:left;">
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;">国家/地区</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">访客数</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">访问次数</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">有效停留率</th>
          </tr>
        </thead>
        <tbody>
          ${topCountries
            .map((c) => {
              const name = COUNTRY_LABELS[c.country] || c.country;
              const eng = c.sessions > 0 ? c.weightedEng / c.sessions : 0;
              return `<tr>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;">${escapeHtml(name)}</td>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;font-weight:600;">${fmtInt(c.users)} 人</td>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;">${fmtInt(c.sessions)} 次</td>
                <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;">${fmtPct(eng)}</td>
              </tr>`;
            })
            .join("")}
        </tbody>
      </table>

      <!-- 8. 30-day Comparison -->
      <h2 style="font-size:15px;margin:24px 0 8px;color:#0e1413;border-left:3px solid #0f766e;padding-left:8px;">六、与近 ${monthlyDays} 天大盘对比</h2>
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:12.5px;">
        <thead>
          <tr style="background:#f4f7f5;color:#4a5854;text-align:left;">
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;">指标</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">最近 ${days} 天</th>
            <th style="padding:7px 10px;border-bottom:1px solid #e1e6e3;text-align:right;">最近 ${monthlyDays} 天</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;">独立访客</td>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;font-weight:600;">${fmtInt(p.activeUsers)} 人</td>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;">${fmtInt(m.activeUsers)} 人</td>
          </tr>
          <tr>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;">总访问次数</td>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;font-weight:600;">${fmtInt(p.sessions)} 次</td>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;">${fmtInt(m.sessions)} 次</td>
          </tr>
          <tr>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;">有效停留率（越高越好）</td>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;font-weight:600;">${fmtPct(p.engagementRate)}</td>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;">${fmtPct(m.engagementRate)}</td>
          </tr>
          <tr>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;">跳出率（越低越好）</td>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;font-weight:600;">${fmtPct(p.bounceRate)}</td>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;">${fmtPct(m.bounceRate)}</td>
          </tr>
          <tr>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;">平均停留时长</td>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;font-weight:600;">${fmtDuration(p.averageSessionDuration)}</td>
            <td style="padding:7px 10px;border-bottom:1px solid #eef1ef;text-align:right;">${fmtDuration(m.averageSessionDuration)}</td>
          </tr>
        </tbody>
      </table>

      <!-- Glossary -->
      <div style="margin-top:24px;padding:12px 14px;background:#f7f9f8;border-radius:8px;font-size:11.5px;line-height:1.7;color:#5d6b67;">
        <strong>10 秒看懂指标：</strong><br/>
        • <strong>独立访客</strong>：来了多少个不同的人（同一人重复来只算 1 人）。<br/>
        • <strong>有效停留率</strong>：进站后停留超过 10 秒、或看了 ≥ 2 个页面、或点过试听/生成的比例，越高越好。<br/>
        • <strong>跳出率</strong>：进来看一眼就关掉的比例，越低越好（标 ⚠ 的页面建议重点优化首屏）。
      </div>

      <p style="margin:14px 0 0;font-size:11px;color:#8c9995;text-align:center;">
        本邮件仅发送至管理员邮箱，数据未公开在 GitHub 仓库或运行日志中。
      </p>
    </div>
  </div>
</body>
</html>`;

  const plainInsights = insights.map((s) => `- ${s.replace(/<[^>]+>/g, "")}`);
  const text = [
    `VoxoraTTS 每周数据简报 (${reportDate})`,
    `================================`,
    `【核心数字 · 最近 ${days} 天】`,
    `- 独立访客：${fmtInt(p.activeUsers)} 人（新访客占 ${newUserPct}%）`,
    `- 总访问次数：${fmtInt(p.sessions)} 次（平均每次看 ${avgPagesPerSession} 页）`,
    `- 有效停留率：${fmtPct(p.engagementRate)} / 跳出率：${fmtPct(p.bounceRate)}`,
    `- 平均停留时长：${fmtDuration(p.averageSessionDuration)}`,
    ``,
    `【本周重点解读】`,
    ...plainInsights,
    ``,
    `【用户核心动作】`,
    ...(activeCoreEvents.length > 0
      ? activeCoreEvents.map((e) => `- ${e.label}：${fmtInt(e.count)} 次（${fmtInt(e.users)} 人）`)
      : [`- 本周期暂未收到核心业务事件`]),
    ``,
    `【流量来源 Top 5】`,
    ...channels.slice(0, 5).map((c) => {
      const ch = CHANNEL_LABELS[c.sessionDefaultChannelGroup] || c.sessionDefaultChannelGroup;
      return `- ${ch}（${c.sessionSourceMedium}）：${fmtInt(c.sessions)} 次（有效停留 ${fmtPct(c.engagementRate)}）`;
    }),
    ``,
    `【热门入口页 Top 5】`,
    ...landing.slice(0, 5).map(
      (l) => `- ${l.landingPagePlusQueryString || "/"}：${fmtInt(l.sessions)} 次（跳出率 ${fmtPct(l.bounceRate)}，停留 ${fmtDuration(l.averageSessionDuration)}）`
    ),
    ``,
    `【近 ${monthlyDays} 天对比】`,
    `- 独立访客：${fmtInt(m.activeUsers)} 人 | 访问：${fmtInt(m.sessions)} 次 | 有效停留率：${fmtPct(m.engagementRate)} | 平均停留：${fmtDuration(m.averageSessionDuration)}`,
  ].join("\n");

  return { subject, html, text };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.primary || !args.monthly) {
    console.error(
      "Usage: node scripts/format-ga4-email.mjs --primary=<7d.json> --monthly=<30d.json> --out-html=<out.html> --out-text=<out.txt> --out-subject=<subj.txt>"
    );
    process.exit(1);
  }
  const primaryData = JSON.parse(fs.readFileSync(args.primary, "utf8"));
  const monthlyData = JSON.parse(fs.readFileSync(args.monthly, "utf8"));
  const reportDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
  }).format(new Date());

  const { subject, html, text } = buildHtmlReport({
    primaryData,
    monthlyData,
    reportDate,
  });

  if (args["out-html"]) fs.writeFileSync(args["out-html"], html, "utf8");
  if (args["out-text"]) fs.writeFileSync(args["out-text"], text, "utf8");
  if (args["out-subject"]) fs.writeFileSync(args["out-subject"], subject, "utf8");
}

main();
