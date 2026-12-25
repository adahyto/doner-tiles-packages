#!/bin/bash
# One run per task and variant: sh run.sh <out> <folder with the doner-tiles-mcp command>
# Variant "llms" gets llms.txt; "check" gets the same and may run the command. Nothing else of the machine is loaded.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=$1
export PATH="$2:$PATH"
MODEL=claude-sonnet-5-6

one() {
  id=$1 variant=$2 dir=$out/$2/$1
  [ -s "$dir/result.json" ] && return
  mkdir -p "$dir" && cd "$dir"
  tools=Read,Write,Edit
  extra=
  allowed=()
  if [ "$variant" = check ]; then
    tools=$tools,Bash
    allowed=(--allowedTools "Bash(doner-tiles-mcp check *)")
    extra="The command \`doner-tiles-mcp check page.html\` checks the page against the library. Run it and fix what it finds before you finish."
  fi
  {
    echo "Write page.html in the current folder: a complete page made with doner-tiles-ui, the stylesheet from ui.doner.cloud, theme minimal."
    echo "$extra"
    echo
    node -p 'require(process.argv[1]).find((t) => t.id === process.argv[2]).task' "$here/tasks.json" "$id"
    echo
    echo "The llms.txt of the library:"
    echo
    cat "$here/llms.txt"
  } | timeout 400 claude -p --safe-mode --strict-mcp-config --no-session-persistence --model "$MODEL" --permission-mode acceptEdits \
    --tools "$tools" "${allowed[@]}" --output-format json > result.json 2> error.txt || echo "$variant/$id: exit $?"
}
export -f one
export here out MODEL
node -p 'require(process.argv[1]).flatMap((t) => [`${t.id} llms`, `${t.id} check`]).join("\n")' "$here/tasks.json" | xargs -P 4 -L 1 bash -c 'one $0 $1'
