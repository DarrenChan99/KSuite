#!/bin/sh
# The site can't import files from outside its own folder. Run this after changing tokens.css.
cd "$(dirname "$0")" && cp tokens.css ../site/app/tokens.css
