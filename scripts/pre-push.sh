#!/bin/sh
set -eu

pnpm run check
exec pnpm test
