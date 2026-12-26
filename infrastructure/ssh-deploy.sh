#!/bin/bash
set -eu
[[ ${SSH_ORIGINAL_COMMAND:-} =~ ^[0-9a-f]{40}$ ]] || exit 2
exec sudo -n /opt/podoprigora/infrastructure/deploy.sh "$SSH_ORIGINAL_COMMAND"
