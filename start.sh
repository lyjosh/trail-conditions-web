#!/usr/bin/env bash
# Run from a VS Code Git Bash terminal on Windows.
set -euo pipefail

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v cygpath >/dev/null 2>&1 || ! command -v powershell.exe >/dev/null 2>&1; then
    printf '%s\n' 'This launcher requires Git Bash on Windows with powershell.exe available.' \
        'In VS Code, select Git Bash as your terminal profile, then run: bash start.sh' >&2
    exit 1
fi

# Convert explicitly and disable MSYS argument rewriting so paths with spaces
# and PowerShell parameters reach the Windows process unchanged.
startup_script="$(cygpath -w "$script_dir/start.ps1")"
# Preserve Node selected by a Git Bash version manager for the child shell.
if command -v node.exe >/dev/null 2>&1; then
    node_path="$(command -v node.exe)"
    export PATH="$(dirname -- "$node_path"):$PATH"
fi
export MSYS_NO_PATHCONV=1
exec powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$startup_script" "$@"
