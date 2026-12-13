# Writing commit messages

The changelog is rendered from commit **subjects and bodies**, so what you commit
is what readers see. Watch out for characters that a **shell** re-interprets —
especially when a message is drafted by an **AI/LLM** and committed through
`git commit -m "..."`.

## Shell escaping

- **PowerShell** treats a backtick as its escape character, so `` `r `` / `` `n `` /
  `` `t `` / `` `b `` become CR / LF / TAB / backspace. A preceding `\` is left
  behind, so `` `resolveVite `` can land in the changelog as a stray `\`, a CR and
  `esolveVite`.
- **bash** runs an unquoted `` `...` `` as command substitution, and `$(...)` / `${...}`
  expand before `git` ever sees them.

The result is invisible control characters, stray `\` and dropped letters.
`sanitizeText` maps the common control characters back to the letter they
replaced (`BEL`→`a`, `BS`→`b`, `FF`→`f`, `VT`→`v`, `TAB`→`t`, `LF`→`n`,
`CR`→`r`, `ESC`→`e`, `NUL`→`0`) and drops the stray `\`, so words like `any`,
`false` and `bin` are restored. It also repairs the common backtick-to-backslash
artifacts (a paired `\yarn cache dir\` or a lone trailing `baseTsdownConfig\`)
back to inline code, while leaving Windows paths and regexes alone. A character
the shell consumed without leaving a trace still cannot be recovered.

## Authoring safely

- Prefer a **file over `-m`**: `git commit -F message.txt`, or a quoted heredoc
  (`git commit -F - <<'EOF' ... EOF`) - nothing is re-interpreted. Avoid assembling
  multi-line messages inline in PowerShell.
- **Default to a subject-only commit.** Only add a body/description when the user
  asks for one or the repository requires it; do not invent a description.
- **Respect the commit limits.** Keep the subject within the repository's
  `commitlint` `header-max-length` (`@commitlint/config-conventional` defaults to
  100 characters) and wrap any requested body to `body-max-line-length`. Run
  `commitlint` or the repository hook when unsure.
- When an AI/LLM drafts the message, strip **typographic characters** before
  committing: curly quotes (`’ “ ”`), em/en dashes (`— –`), non-breaking spaces,
  zero-width characters and emoji all survive into the changelog and can break
  `commitlint` or the markdown.
- **Preview the entry**: `dbx changelog --dry-run` prints the proposed entry —
  check it for stray `\`, `\r`, `\b`, `\t` or mojibake before releasing.
- Prefer to highlight references and nouns like `npm`, `index.ts`, `some/path`, `https://hello.world`, `Vite`, `SomeType`, `funcName()`, `import { ... } from 'yes'`, `#fff`, `a-package-name`, and so on in the commit messages, for better readability for end-users.
- Agents: load the official `deltabox-toolchain` skill once before the first commit in a batch and reuse it for the rest. It repeats this guidance and adds the project-availability rules for running `dbx` commands.
