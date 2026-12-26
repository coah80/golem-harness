#!/bin/bash
socat TCP-LISTEN:25565,bind=127.0.0.1,fork,reuseaddr UNIX-CONNECT:/pipe/minecraft.sock &
: > bot.log
trap 'kill $(jobs -p); exit' TERM
pause=5
while true; do
    started=$SECONDS
    node /golem/bot.js >> bot.log 2>&1 &
    wait $!
    if ((SECONDS - started > 60)); then pause=5; fi
    sleep $pause
    pause=$((pause < 60 ? pause * 2 : 60))
done
