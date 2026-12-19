#!/usr/bin/env bash
# Download the official Iranian elementary textbooks (پایه ۱ تا ۶) from the
# ministry server chap.oerp.ir into public/books/, so the app ships the
# books inside its own repository (offline-friendly, no external hosting).
#
# Source of truth: http://chap.oerp.ir/school-books (اداره کل نظارت بر نشر
# و توزیع مواد آموزشی). Codes and folders mirror src/content/books.ts.
#
# Usage: bash scripts/fetch-books.sh [destination-dir]
set -u

BASE="http://chap.oerp.ir/sites/default/files/lbooks/1405-1406"
DEST="${1:-public/books}"

# grade|folder|code
BOOKS="
1|8|101
1|8|103
1|8|104
1|8|105
1|8|106
2|9|201
2|9|202
2|9|203
2|9|204
2|9|205
2|9|206
3|10|301
3|10|302
3|10|303
3|10|304
3|10|305
3|10|306
3|10|307
4|12|401
4|12|402
4|12|403
4|12|404
4|12|405
4|12|406
4|12|407
4|12|408
5|13|501
5|13|502
5|13|503
5|13|504
5|13|505-New
5|13|506
5|13|507
5|13|508
6|32|601
6|32|602
6|32|603
6|32|604
6|32|605
6|32|606
6|32|607
6|32|608
6|32|612
6|32|617
"

JOBS=4

fetch_one() {
  grade="$1"; folder="$2"; code="$3"
  dir="$DEST/grade-$grade"
  file="$dir/C$code.pdf"
  mkdir -p "$dir"
  # Skip when a complete file is already there.
  if [ -s "$file" ] && [ "$(head -c 5 "$file")" = "%PDF-" ]; then
    echo "skip  $file"
    return 0
  fi
  tmp="$file.part"
  if curl -fsSL --retry 3 --retry-delay 2 --max-time 240 -o "$tmp" "$BASE/$folder/C$code.pdf" \
     && [ "$(head -c 5 "$tmp")" = "%PDF-" ]; then
    mv "$tmp" "$file"
    echo "ok    $file ($(du -h "$file" | cut -f1))"
  else
    rm -f "$tmp"
    echo "FAIL  C$code.pdf (grade $grade, folder $folder)"
    return 1
  fi
}
export -f fetch_one
export BASE DEST

printf '%s\n' "$BOOKS" | sed '/^$/d' | \
  awk -F'|' '{print $1"|"$2"|"$3}' | \
  xargs -P "$JOBS" -I{} bash -c 'IFS="|" read -r g f c <<< "{}"; fetch_one "$g" "$f" "$c"'

failed=0
printf '%s\n' "$BOOKS" | sed '/^$/d' | while IFS='|' read -r g f c; do
  file="$DEST/grade-$g/C$c.pdf"
  if [ ! -s "$file" ] || [ "$(head -c 5 "$file")" != "%PDF-" ]; then
    echo "MISSING: $file"
  fi
done

echo "--- summary ---"
du -sh "$DEST" 2>/dev/null
find "$DEST" -name '*.pdf' | wc -l
