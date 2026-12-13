import fs from 'node:fs';

const file = 'RELEASE_NOTES.md';
const limit = 120_000;
let body = fs.readFileSync(file, 'utf8').trim();

if (body.length > limit) {
    const suffix =
        '\n\n---\n\n_Release notes truncated. See [CHANGELOG.md](https://github.com/deltabox-studio/toolchain/blob/main/CHANGELOG.md) for the full history._';
    body = body.slice(0, limit - suffix.length).replace(/\n[^\n]*$/, '');
    // The cut can land inside collapsed sections. Close them so the truncation
    // note stays outside the `<details>` blocks and the HTML remains balanced.
    const open =
        (body.match(/<details\b/g) ?? []).length - (body.match(/<\/details>/g) ?? []).length;
    const closers = open > 0 ? `${'\n</details>'.repeat(open)}\n` : '';
    body = `${body}${closers}${suffix}`;
    fs.writeFileSync(file, `${body}\n`);
}
