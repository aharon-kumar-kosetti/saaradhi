import { describe, expect, it } from 'vitest';

import { escapeHtml, renderSharePage } from './share.html.js';
import type { ShareMeta } from './share.types.js';

const BASE_META: ShareMeta = {
  id: 'shr_abc123',
  form_code: 'pension',
  title: 'Pension Form <Test>',
  language: 'en',
  fields: [
    { label: 'Name', value: 'Ravi "Kumar"' },
    { label: 'Notes', value: '' },
    { label: 'Address', value: '—' },
  ],
  explanation: ['Check <all> details & sign.'],
  created_at: '2026-12-01T00:00:00.000Z',
  expires_at: '2026-12-08T00:00:00.000Z',
};

describe('share.html', () => {
  it('escapes HTML special characters', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });

  it('renders escaped English share page with pending edit banner', () => {
    const html = renderSharePage(BASE_META, { edited: true, pendingEdits: 2 });
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('Pension Form &lt;Test&gt;');
    expect(html).toContain('Ravi &quot;Kumar&quot;');
    expect(html).toContain('Check &lt;all&gt; details &amp; sign.');
    expect(html).toContain('Thank you. Your suggested changes were saved');
    expect(html).toContain('Suggested edit(s) waiting for review: 2');
    expect(html).toContain('href="/share/shr_abc123/form.pdf"');
  });

  it('renders Telugu and Hindi variants and omits explanation section when empty', () => {
    const te = renderSharePage({ ...BASE_META, language: 'te', explanation: [] });
    expect(te).toContain('<html lang="te">');
    expect(te).not.toContain('<h2>వివరణ</h2>');

    const hi = renderSharePage({ ...BASE_META, language: 'hi' });
    expect(hi).toContain('<html lang="hi">');
    expect(hi).toContain('साझा किया गया फ़ॉर्म');
  });
});
