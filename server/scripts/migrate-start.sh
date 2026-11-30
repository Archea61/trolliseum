#!/bin/sh
set -eu

mkdir -p /app/data

# Existing volumes may contain the original schema but no Prisma history.
# Only baseline in response to Prisma's P3005; fresh databases use normal deploy.
if OUTPUT=$(npx prisma migrate deploy 2>&1); then
  echo "$OUTPUT"
else
  echo "$OUTPUT"
  if echo "$OUTPUT" | grep -q 'P3005'; then
    npx prisma migrate resolve --applied 20261122153031_init
    npx prisma migrate deploy
  else
    exit 1
  fi
fi