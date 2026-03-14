#!/usr/bin/env bash
set -euo pipefail

PORTS=(3000 3001 3002 3003 4000 5555 5556)

is_killable_dev_command() {
  local command="$1"

  case "$command" in
    node|next-server|npm|nest)
      return 0
      ;;
    *)
      return 1
      ;;
  esac
}

is_ignorable_non_vm_process() {
  local command="$1"
  local port="$2"

  # VS Code helper may keep a loopback listener on 4000; do not block restart for this case.
  if [[ "$port" == "4000" && "$command" == Code* ]]; then
    return 0
  fi

  # Android emulator commonly uses 5554-5556 (qemu/emulator/adb); do not block local web/backend startup.
  if [[ "$port" =~ ^555[56]$ ]] && [[ "$command" == qemu* || "$command" == emulator* || "$command" == adb* ]]; then
    return 0
  fi

  return 1
}

kill_signal_pass() {
  local signal="$1"
  local port command pid

  for port in "${PORTS[@]}"; do
    while read -r command pid; do
      [[ -z "${command:-}" || -z "${pid:-}" ]] && continue
      if is_killable_dev_command "$command"; then
        kill "-${signal}" "$pid" 2>/dev/null || true
      fi
    done < <(lsof -nP -iTCP:"$port" -sTCP:LISTEN 2>/dev/null | awk 'NR>1 {print $1, $2}')
  done
}

kill_signal_pass TERM
sleep 1
kill_signal_pass KILL

blocked=0

echo "Checking required ports: ${PORTS[*]}"

for port in "${PORTS[@]}"; do
  while read -r command pid; do
    [[ -z "${command:-}" || -z "${pid:-}" ]] && continue
    if is_killable_dev_command "$command"; then
      blocked=1
      echo "Port ${port} is still occupied by ${command} (PID ${pid})."
    elif is_ignorable_non_vm_process "$command" "$port"; then
      echo "Port ${port} has non-VMOneHub process ${command} (PID ${pid}) on loopback; ignoring."
    else
      blocked=1
      echo "Port ${port} is used by non-VMOneHub process: ${command} (PID ${pid})."
    fi
  done < <(lsof -nP -iTCP:"$port" -sTCP:LISTEN 2>/dev/null | awk 'NR>1 {print $1, $2}')
done

if [[ "$blocked" -eq 1 ]]; then
  echo "Cannot continue because required ports are occupied."
  exit 1
fi

echo "VMOneHub dev ports are free."
