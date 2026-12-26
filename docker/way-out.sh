#!/bin/bash
exec > /pipe/way-out.log 2>&1
node /window.js &
exec node /tunnel.js "$1"
