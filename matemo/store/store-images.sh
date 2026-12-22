#!/bin/sh
# Makes the store files from store-images.html (headless Chrome; Semt's apps/speys-semt/magaza/magaza-gorselleri.sh).
#   sh store/store-images.sh [output folder]     default ~/Downloads/matematik-store-images
#   sh store/store-images.sh screens             after screens/*.png or art/ change (capture.mjs, art.mjs): embeds them,
#                                                the logo (frontend/app/icon.png) and the characters into store-images-screens.js
# Output: <lang>/play-phone-<n>.png (1080×1920), <lang>/play-feature.png (1024×500),
#         <lang>/app-store-iphone-<n>.jpg (1206×2622; App Store refuses PNG with alpha), <lang>/app-store-ipad-<n>.jpg (2064×2752).
set -e
cd "$(dirname "$0")"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PAGE="file://$PWD/store-images.html"
FRAMES=6

# A page opened from disk (file://) can't hand a separate image file to the canvas; a data: address it can.
if [ "$1" = "screens" ]; then
  TMP=$(mktemp -d)
  {
    printf '// Made by store-images.sh screens; do not edit. Source: screens/*.png, ../frontend/app/icon.png, art/, ../frontend/public\n'
    printf 'window.SCREENS = {\n'
    for f in screens/*.png; do
      name=$(basename "$f" .png)
      sips -s format jpeg -s formatOptions 86 "$f" --out "$TMP/$name.jpg" >/dev/null
      printf '  "%s": "data:image/jpeg;base64,%s",\n' "$name" "$(base64 < "$TMP/$name.jpg" | tr -d '\n')"
    done
    printf '};\n'
    printf 'window.LOGO = "data:image/png;base64,%s";\n' "$(base64 < ../frontend/app/icon.png | tr -d '\n')"
    # The characters (art/: art.mjs, explorers.mjs; the space game's pictures), with their transparent ground
    printf 'window.ART = {\n'
    for f in art/*.png ../frontend/public/space/ship.webp ../frontend/public/space/meteor_*.webp; do
      name=$(basename "$f"); name=${name%.*}
      case "$f" in *.webp) type=webp ;; *) type=png ;; esac
      printf '  "%s": "data:image/%s;base64,%s",\n' "$name" "$type" "$(base64 < "$f" | tr -d '\n')"
    done
    printf '};\n'
  } > store-images-screens.js
  rm -rf "$TMP"
  ls -la store-images-screens.js
  exit 0
fi

OUT="${1:-$HOME/Downloads/matematik-store-images}"
shot() { # query width height scale file
  perl -e 'alarm 40; exec @ARGV' "$CHROME" --headless=new --hide-scrollbars --allow-file-access-from-files \
    --virtual-time-budget=6000 --force-device-scale-factor="$4" --window-size="$2,$3" --screenshot="$5" "$PAGE?one=1&$1" 2>/dev/null
}
jpg() { sips -s format jpeg -s formatOptions 92 "$1" --out "$2" >/dev/null && rm "$1"; }

for lang in tr; do
  mkdir -p "$OUT/$lang"
  shot "fmt=feature&lang=$lang" 1024 500 1 "$OUT/$lang/play-feature.png"
  n=1
  while [ $n -le $FRAMES ]; do
    shot "fmt=play&n=$n&lang=$lang" 432 768 2.5 "$OUT/$lang/play-phone-$n.png"
    shot "fmt=ios&n=$n&lang=$lang" 402 874 3 "$OUT/$lang/ios.png" && jpg "$OUT/$lang/ios.png" "$OUT/$lang/app-store-iphone-$n.jpg"
    shot "fmt=ipad&n=$n&lang=$lang" 1032 1376 2 "$OUT/$lang/ipad.png" && jpg "$OUT/$lang/ipad.png" "$OUT/$lang/app-store-ipad-$n.jpg"
    n=$((n + 1))
  done
done
echo "$OUT"
