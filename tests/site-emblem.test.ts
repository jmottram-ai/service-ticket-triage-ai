
import { test } from "node:test";
import assert from "node:assert/strict";
import { handleRequest } from "../src/index.ts";

async function page(path = "/") {
  const res = await handleRequest(new Request("https://triage.jmottram-ai.com" + path));
  return { res, html: await res.text() };
}
function emblemLink(html: string) {
  const m = html.match(/<a class="home-link site-emblem-link"[^>]*>[\s\S]*?<\/a>/);
  assert.ok(m, "site emblem back-home link is present");
  return m[0];
}

test("header back-home button is the site emblem linking to https://jmottram-ai.com in the same tab", async () => {
  const { html } = await page();
  const a = emblemLink(html);
  assert.match(a, /^<a class="home-link site-emblem-link" href="https:\/\/jmottram-ai\.com">/);
  assert.doesNotMatch(a, /\starget=/);
  assert.doesNotMatch(html, /← jmottram-ai\.com/);
  const how = html.indexOf('class="writeup-link"');
  assert.ok(how > 0 && how < html.indexOf(a), "emblem stays after How this works in the header links");
  assert.match(html, />How this works</);
});

test("site emblem accessible name comes from the image alt, with no aria-label, title, or visible text", async () => {
  const { html } = await page();
  const a = emblemLink(html);
  assert.match(a, /<img class="site-emblem" src="https:\/\/jmottram-ai\.com\/brand\/site-emblem-dark\.svg" alt="Back to jmottram-ai\.com home" width="40" height="40"/);
  assert.doesNotMatch(a, /aria-label=/);
  assert.doesNotMatch(a, /\stitle=/);
  const inner = a.replace(/^<a[^>]*>/, "").replace(/<\/a>$/, "").replace(/<img[^>]*>/, "");
  assert.equal(inner.trim(), "", "no visible text inside the link");
  assert.doesNotMatch(a, /loading="lazy"/);
});

test("site emblem stays distinct from the Back to Territory Map link", async () => {
  const { html } = await page("/?account=lone-star-pipeline");
  assert.match(html, /id="backToMap" href="https:\/\/map\.jmottram-ai\.com\/">← Back to Territory Map<\/a>/);
  assert.doesNotMatch(html, /id="backToMap"[^>]*site-emblem/);
});

test("site emblem button is a 48px round tap target with hover and focus styles, sticky header, and fallback", async () => {
  const { html } = await page();
  const rule = html.match(/\.home-link\.site-emblem-link\{[^}]*\}/);
  assert.ok(rule, "button rule exists");
  assert.match(rule[0], /width:48px/);
  assert.match(rule[0], /height:48px/);
  assert.match(rule[0], /border-radius:50%/);
  assert.match(html, /\.site-emblem\{display:block;width:40px;height:40px/);
  assert.match(html, /\.home-link\.site-emblem-link:hover\{/);
  assert.match(html, /\.home-link\.site-emblem-link:focus-visible\{outline:3px solid/);
  assert.match(html, /header\{position:sticky;top:0/);
  assert.match(html, /scroll-padding-top:calc\(var\(--site-header-h,0px\)/);
  assert.match(html, /site-emblem-fallback/);
});

test("CSP allows the site emblem from the hub origin only, and keeps the analytics beacon", async () => {
  const { res, html } = await page();
  const csp = res.headers.get("content-security-policy") ?? "";
  assert.match(csp, /img-src 'self' data: https:\/\/jmottram-ai\.com;/);
  assert.doesNotMatch(csp, /img-src[^;]*\*/);
  assert.match(csp, /default-src 'none'/);
  assert.match(html, /cloudflareinsights\.com\/beacon\.min\.js/);
});

test("phones keep only a slim fixed bar with the product name and the emblem", async () => {
  const { html } = await page();
  assert.match(html, /@media\(max-width:760px\)\{header\{position:relative;padding-top:68px\}\.brand-lockup\{position:fixed;top:0;left:0;right:0;height:60px/);
  assert.match(html, /\.header-links \.home-link\.site-emblem-link\{position:fixed;top:6px;right:12px/);
  assert.match(html, /<div class="brand-lockup"><h1>/);
  assert.equal((html.match(/site-emblem-link/g) || []).length >= 1, true);
  assert.equal((html.match(/<a class="home-link site-emblem-link"/g) || []).length, 1, "one emblem link only");
});
