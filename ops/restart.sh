#!/bin/bash
# Installed by the host administrator. Never execute a checkout file as root.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/bin
if systemctl restart blog.service &&
   curl -fsS --retry 5 --retry-connrefused --retry-delay 1 --max-time 6 http://127.0.0.1:4321/api/health &&
   page=$(curl -fsS --max-time 5 http://127.0.0.1:4321/) &&
   grep -q '<h2><a href="/blog/' <<< "$page"; then
  exit 0
fi

echo "Blog check failed, restoring the previous release if available" >&2
cd /var/lib/blog-publisher
if [ -L previous ]; then
  runuser -u blog-publisher -- mv -T previous current
  systemctl restart blog.service
fi
exit 1
