## Summary

<!-- Describe what this Pull Request changes and why. -->

## Type of Change

- [ ] Bug fix (non-breaking change that fixes an issue)
- [ ] New feature or study tool improvement
- [ ] Story content / transcript / cheat sheet / quiz update
- [ ] Accessibility, responsive layout, or performance enhancement
- [ ] Documentation or repository governance update

## Verification Checklist

- [ ] Tested locally via `python -m http.server 8080` (zero console or page errors)
- [ ] Checked across Desktop (`> 860px`) and Mobile (`<= 860px`) viewports with `0px` horizontal overflow
- [ ] Verified all 4 WCAG themes (`Light`, `Dark`, `Sepia`, `High Contrast`)
- [ ] Verified `py_compile` and `node --check` pass cleanly
- [ ] If frontend files changed, bumped ONLY `SHELL_CACHE` in `sw.js` (never touching `OFFLINE_STORIES_CACHE`)
- [ ] Confirmed `creator-kit/` and `sync-worker/` remain isolated from `sw.js` precaching
- [ ] No API keys, tokens, temporary files, or `__pycache__` committed

## Screenshots / Notes (if UI changed)

<!-- Attach before/after screenshots for visual changes. -->
