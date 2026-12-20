import React, { useId, useMemo } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import './github-readme.css';

type Props = { content: string; source: string; fileUrl?: string; plainText?: boolean };

function resourceUrl(value: string, source: string, image: boolean, fileUrl?: string): string | null {
  if (!value.trim()) return null;
  if (!image && value.startsWith('#')) return value;
  try {
    const base = image ? source : fileUrl || source;
    const url = new URL(value, base);
    if (!['https:', 'http:'].includes(url.protocol)) return !image && url.protocol === 'mailto:' ? url.href : null;
    if (url.username || url.password) return null;
    // GitHub blob image links are HTML pages; request the actual raw asset.
    if (image && url.hostname === 'github.com') url.pathname = url.pathname.replace('/blob/', '/raw/');
    return url.href;
  } catch { return null; }
}

export function renderGithubReadme(content: string, source: string, fileUrl?: string): string {
  const parsed = marked.parse(content, { async: false, gfm: true, breaks: false }) as string;
  const safe = DOMPurify.sanitize(parsed, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'iframe', 'object', 'embed', 'form'],
    FORBID_ATTR: ['style', 'srcset', 'name'],
    SANITIZE_NAMED_PROPS: true,
  });
  const document = new DOMParser().parseFromString(safe, 'text/html');
  document.querySelectorAll<HTMLImageElement>('img').forEach(img => {
    const url = resourceUrl(img.getAttribute('src') || '', source, true, fileUrl);
    if (url) img.src = url; else img.removeAttribute('src');
    img.loading = 'lazy'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
  });
  document.querySelectorAll<HTMLAnchorElement>('a').forEach(a => {
    const url = resourceUrl(a.getAttribute('href') || '', source, false, fileUrl);
    if (url) a.setAttribute('href', url); else a.removeAttribute('href');
    if (url && !url.startsWith('#')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  });
  // Media paths in inline HTML follow the same README directory as images.
  document.querySelectorAll<HTMLElement>('video, audio, source').forEach(el => {
    if (!el.hasAttribute('src')) return;
    const url = resourceUrl(el.getAttribute('src') || '', source, true, fileUrl);
    if (url) el.setAttribute('src', url); else el.removeAttribute('src');
    el.removeAttribute('autoplay');
    if (el.tagName !== 'SOURCE') el.setAttribute('controls', '');
  });
  const seen = new Map<string, number>();
  document.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(h => {
    const slug = (h.textContent || '').trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
    const index = seen.get(slug) || 0; seen.set(slug, index + 1);
    h.setAttribute('data-readme-anchor', slug + (index ? `-${index}` : ''));
  });
  return document.body.innerHTML;
}

export function GithubReadme({ content, source, fileUrl, plainText }: Props) {
  const id = useId();
  const html = useMemo(() => plainText ? '' : renderGithubReadme(content, source, fileUrl), [content, source, fileUrl, plainText]);
  if (plainText) return <div className="github-readme-plain">{content}</div>;
  return <div id={id} className="github-readme" onClick={event => {
    const anchor = (event.target as Element).closest('a[href^="#"]');
    if (!anchor) return;
    event.preventDefault();
    const hash = anchor.getAttribute('href')?.slice(1) || '';
    let target = hash;
    try { target = decodeURIComponent(hash); } catch { /* Keep malformed fragments local. */ }
    const heading = [...event.currentTarget.querySelectorAll('[data-readme-anchor],[id]')].find(el => el.getAttribute('data-readme-anchor') === target || el.id === target || el.id === `user-content-${target}`);
    heading?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }} dangerouslySetInnerHTML={{ __html: html }} />;
}
