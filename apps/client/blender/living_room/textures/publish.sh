#!/bin/sh
# Converts finals to WebP into the art folder: publish.sh floor wall ...
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
ART="$HERE/../../../../../packages/jelly-stage/art/living-room"
M=/opt/homebrew/bin/magick
for name in "$@"; do
  case $name in
    rug) size=1024x1024 ;;
    poster_a|poster_b) size=384x512 ;;
    arcade_side) size=512x1024 ;;
    *) size=512x512 ;;
  esac
  $M "$HERE/final/$name.png" -alpha off -colorspace sRGB -resize "$size!" -strip -quality 82 "$ART/$name.webp"
  printf '%s %s %s bytes\n' "$name" "$($M "$ART/$name.webp" -format '%wx%h' info:)" "$(stat -f %z "$ART/$name.webp")"
done
du -ch "$ART"/*.webp | tail -1
