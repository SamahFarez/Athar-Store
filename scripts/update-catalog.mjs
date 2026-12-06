// Builds apps.json from all of your public GitHub repositories.
// A repository is listed when it has an athar.json file AND a release (tag v<number>) with an .apk.
import fs from 'node:fs';

const owner = process.env.GITHUB_REPOSITORY_OWNER;
const self = (process.env.GITHUB_REPOSITORY || '').split('/')[1];
const H = {
  Authorization: `Bearer ${process.env.GH_TOKEN}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'athar-catalog'
};

async function api(p) {
  const r = await fetch('https://api.github.com' + p, { headers: H });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(p + ' → HTTP ' + r.status);
  return r.json();
}
async function file(repo, p, ref) {
  const j = await api(`/repos/${owner}/${repo}/contents/${p}?ref=${encodeURIComponent(ref)}`);
  if (!j || !j.content) return null;
  return Buffer.from(j.content, 'base64').toString('utf8');
}
async function latest(repo) {
  const r = await api(`/repos/${owner}/${repo}/releases/latest`);
  if (!r) return null;
  const m = /^v(\d+)$/.exec(r.tag_name || '');
  const apk = (r.assets || []).find(a => a.name.toLowerCase().endsWith('.apk'));
  if (!m || !apk) return null;
  return { vc: +m[1], asset: apk, date: (r.published_at || r.created_at || '').slice(0, 10) };
}
const json = s => { try { return JSON.parse(s.replace(/^﻿/, '')); } catch (e) { return null; } };

const repos = [];
for (let page = 1; ; page++) {
  const list = await api(`/users/${owner}/repos?type=owner&per_page=100&page=${page}`);
  if (!list || !list.length) break;
  repos.push(...list);
  if (list.length < 100) break;
}

const apps = [];
let store = null;
for (const r of repos) {
  if (r.private || r.archived || r.fork) continue;
  try {
    const rel = await latest(r.name);
    if (r.name === self) {
      if (rel) store = {
        versionCode: rel.vc,
        package: 'com.athar.app',
        apk: `https://github.com/${owner}/${r.name}/releases/latest/download/${rel.asset.name}`,
        page: r.has_pages ? `https://${owner.toLowerCase()}.github.io/${r.name}/` : ''
      };
      continue;
    }
    const raw = await file(r.name, 'athar.json', r.default_branch);
    if (!raw) continue;
    const a = json(raw);
    if (!a) { console.log('⚠ athar.json is not valid in', r.name); continue; }
    if (a.hidden) { console.log('– hidden:', r.name); continue; }
    if (!rel) { console.log('… no build published yet in', r.name); continue; }
    let pkg = a.package || '';
    if (!pkg) {
      const cc = json((await file(r.name, 'capacitor.config.json', r.default_branch)) || '');
      pkg = (cc && cc.appId) || '';
    }
    apps.push({
      id: a.id || r.name,
      name: a.name || r.name,
      nameAr: a.nameAr || '',
      cat: a.cat || 'other',
      c1: a.c1 || '#145a5f',
      c2: a.c2 || '#062326',
      glyph: a.glyph || '',
      icon: a.icon ? `https://raw.githubusercontent.com/${owner}/${r.name}/${r.default_branch}/${a.icon}?v=${rel.vc}` : '',
      tagline: a.tagline || '',
      desc: a.desc || '',
      changes: a.changes || [],
      version: a.version || ('1.' + rel.vc),
      versionCode: rel.vc,
      size: Math.max(0.1, Math.round(rel.asset.size / 104857.6) / 10),   // MB, one decimal, from the real APK
      updated: rel.date,
      package: pkg,
      // web version: "web" in athar.json, or the repo's GitHub Pages site (published by its website.yml)
      web: /^https:\/\//.test(a.web || '') ? a.web : (r.has_pages ? `https://${owner.toLowerCase()}.github.io/${r.name}/` : ''),
      apk: `https://github.com/${owner}/${r.name}/releases/latest/download/${rel.asset.name}`
    });
    console.log('✓', r.name, 'build', rel.vc, pkg ? '(' + pkg + ')' : '(no appId found)');
  } catch (e) {
    console.log('⚠ skipped', r.name, '-', e.message);
  }
}

apps.sort((x, y) => (y.updated || '').localeCompare(x.updated || '') || x.name.localeCompare(y.name));
const out = { store: store || { versionCode: 0, package: 'com.athar.app', apk: '' }, apps };
const next = JSON.stringify(out, null, 2) + '\n';
let prev = '';
try { prev = fs.readFileSync('apps.json', 'utf8'); } catch (e) {}
if (prev !== next) {
  fs.writeFileSync('apps.json', next);
  console.log(`apps.json updated: ${apps.length} app(s)`);
} else {
  console.log('No change');
}
