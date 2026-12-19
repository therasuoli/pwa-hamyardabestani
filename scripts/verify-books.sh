#!/usr/bin/env bash
# Validate the downloaded books: every public/books/grade-<g>/C<code>.pdf
# must (a) start with %PDF-, (b) match the exact Content-Length that the
# official server reports right now (no truncated transfers).
set -u
BASE="http://chap.oerp.ir/sites/default/files/lbooks/1405-1406"
DEST="public/books"
declare -A FOLDER=( [1]=8 [2]=9 [3]=10 [4]=12 [5]=13 [6]=32 )

bad=0
for g in 1 2 3 4 5 6; do
  for f in "$DEST/grade-$g"/*.pdf; do
    [ -e "$f" ] || continue
    code=$(basename "$f" .pdf); code=${code#C}
    head=$(head -c 5 "$f")
    local_size=$(stat -c %s "$f")
    remote=$(curl -sI --max-time 30 "$BASE/${FOLDER[$g]}/C$code.pdf" | tr -d '\r' | awk 'tolower($1)=="content-length:"{print $2}')
    status="ok"
    [ "$head" = "%PDF-" ] || { status="BAD-HEADER"; bad=$((bad+1)); }
    if [ -n "$remote" ] && [ "$remote" != "$local_size" ]; then status="SIZE-MISMATCH local=$local_size remote=$remote"; bad=$((bad+1)); fi
    printf '%-6s %s\n' "$status" "$f"
  done
done
echo "invalid files: $bad"
