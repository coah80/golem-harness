#!/bin/bash
node /window.js &
exec socat UNIX-LISTEN:/pipe/minecraft.sock,fork,mode=600 "TCP:$1"
