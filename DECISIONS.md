# Decisions

- Preserve the existing application identifier to retain access to production data. Debug builds use a separate profile by default.
- Identify starter folder roles by Windows file identity. User-visible names and interface language are independent.
- Preserve database keys used by previous releases. Translate system labels when displayed, leaving user-authored text intact.
- Use Git tags and Releases for distribution. Ship source for v0.1.2. Installer execution is outside the authorized test scope.
- A workspace is a root folder that the user explicitly creates or opens. Only explicit project creation provisions the six tab folders. Discovering existing projects leaves their folder layout intact.
- v0.1.4 uses the existing SQLite settings and CSS/Web Animations. The OS reduced-motion preference always wins. New profiles use Matte Black and Refined. Native folder selection and document contents keep their original rendering.
