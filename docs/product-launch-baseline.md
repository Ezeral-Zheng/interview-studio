# Consumer-product development baseline

Date: 2026-10-30

The rollback baseline is the annotated tag `snapshot-2026-10-30`, commit `c872fcc7182531aed7954ef9488b89ad2f30c6f2`, tree `9bfc9a9ddc6dbf4f6b910c82c95bffcd80ed7799`.

A full-history local Git bundle was verified and cloned into a fresh temporary directory. Checking out the tag recovered 220 tracked files and exactly the same commit/tree. The temporary restore was removed after verification. Ignored backups and machine-readable proof are in `outputs/checkpoints/`.

New implementation proceeds on `codex/product-launch-20261030`. The original tag is retained. Runtime secrets, private files and databases require their own operational backup and are not included in a source-code rollback.

User decisions: continue TikHub XHS knowledge collection; email verification-code sign-in; evaluate personal Alipay access first because there is no business licence. Preserve the current student school/programme/material entry flow and keep operation local.

Before applying new migrations, a separate private runtime backup captured 11 state files, including 5 SQLite databases using consistent SQLite backups and successful quick checks, plus the ignored local environment configuration. It is stored at `outputs/checkpoints/runtime-before-product-20261030/` with mode 0700 and private files mode 0600. These are local-only backups and are not committed.
