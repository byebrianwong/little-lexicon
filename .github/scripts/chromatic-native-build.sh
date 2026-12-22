#!/usr/bin/env bash
# Builds the native Storybook for one platform with the Chromatic CLI.
#
# Usage: chromatic-native-build.sh <ios|android>
#
# The CLI sends all of Xcode's or Gradle's output to a log file in the output
# directory and prints almost nothing while it works. A job log then shows no
# progress for half an hour or more. This script runs the CLI in the background
# and prints the end of that log every minute, so the job log shows where the
# build is and a stuck build can be seen while it is still running.
set -euo pipefail

platform="$1"
out=build
mkdir -p "$out"

npx chromatic react-native-build --platform="$platform" --output-dir="$out" &
pid=$!

start=$(date +%s)
while kill -0 "$pid" 2>/dev/null; do
  sleep 60
  if kill -0 "$pid" 2>/dev/null; then
    echo "--- $(( ($(date +%s) - start) / 60 )) min: end of the build log"
    tail -n 15 "$out"/*.log 2>/dev/null || echo "(no log file yet)"
  fi
done

wait "$pid"
