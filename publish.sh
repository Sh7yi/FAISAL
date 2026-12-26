#!/bin/bash
# Publishes app/ to the gh-pages branch (the live page) and the whole project to the atlas branch.
set -e; cd /home/claude/atlas; V="atlas-$(date +%s)"; sed -i "s/^const V='[^']*'/const V='$V'/" app/sw.js 2>/dev/null || true; sed -i "s/const V='atlas-[0-9]*'/const V='$V'/" app/sw.js
git add -A; git commit -qm "$1

Co-Authored-By: Claude <noreply@anthropic.com>" || true; git push -q origin atlas
rm -rf /tmp/pg2; git clone -q --depth 1 -b gh-pages https://github.com/Sh7yi/faisal /tmp/pg2; cd /tmp/pg2; git config user.name Claude; git config user.email noreply@anthropic.com; find . -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +; cp -r /home/claude/atlas/app/. .; touch .nojekyll; git add -A; git commit -qm "$1

Co-Authored-By: Claude <noreply@anthropic.com>"; git push -q origin gh-pages; git log -1 --format='%h %s'
