# Decisions

- Start 0.2.0 from 485ccdc, which includes the v0.1.7 candidate fixes. v0.1.6 is the stable baseline for distribution.
- Use one lazy OCR engine per document. Reuse it across scanned pages and terminate it at the document boundary, on cancellation or after failure. The bilingual six-page comparison supports this choice. Keep the idle OCR engine count at zero.
- Retain schema 2. Streaming SHA-256 through a validated read handle bounds allocation during duplicate detection and commit-time verification. The final digest check protects citations from files changing during extraction.
- Keep state near its owning React feature. Pass stable project/document IDs between features. Keep the shell responsible for coordinated navigation and draft protection. The local database remains authoritative across restarts.

- Preserve the existing application identifier to retain access to production data. Debug builds use a separate profile by default.
- Identify starter folder roles by Windows file identity. User-visible names and interface language are independent.
- Preserve database keys used by previous releases. Translate system labels when displayed, leaving user-authored text intact.
- Use Git tags and Releases for distribution. Ship source for v0.1.2. Installer execution is outside the authorized test scope.
- A workspace is a root folder that the user explicitly creates or opens. Only explicit project creation provisions the six tab folders. Discovering existing projects leaves their folder layout intact.
- v0.1.4 uses the existing SQLite settings and CSS/Web Animations. The OS reduced-motion preference always wins. New profiles use Matte Black and Refined. Native folder selection and document contents keep their original rendering.
