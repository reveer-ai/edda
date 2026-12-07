#!/bin/sh
# edda-ai post-checkout hook. edda init rewrites this file on every run, so don't edit it.
# It gives a worktree its copy of the record after a checkout: a detached checkout of the edda
# branch at .edda/, and edda, a link to it. That covers every new worktree, and the main one
# after checking out a commit that tracked edda/ removed the link. It never changes an existing
# edda or .edda. A hook the project had before Edda's is kept as post-checkout.pre-edda, and
# runs first, with the same arguments and exit status.

status=0
if [ -x "$0.pre-edda" ]; then
  "$0.pre-edda" "$@"
  status=$?
fi

set_up_record() {
  top=$(git rev-parse --show-toplevel 2>/dev/null) || return
  top=$(cd "$top" 2>/dev/null && pwd -P) || return
  case $top in */.edda) return ;; esac
  git rev-parse --verify -q refs/heads/edda >/dev/null 2>&1 || return
  if [ ! -e "$top/.edda" ] && [ ! -L "$top/.edda" ]; then
    common=$(cd "$(git rev-parse --git-common-dir)" 2>/dev/null && pwd -P) || return
    if ! git -c core.hooksPath="$common/edda-no-hooks" worktree add -q --force --detach "$top/.edda" edda >/dev/null 2>&1; then
      echo "edda: couldn't check out the record at $top/.edda; run edda init there" >&2
      return
    fi
  fi
  [ -d "$top/.edda" ] && [ ! -e "$top/edda" ] && [ ! -L "$top/edda" ] || return
  case $(uname -s 2>/dev/null) in
    MINGW* | MSYS* | CYGWIN*)
      cmd //c mklink //J "$(cygpath -w "$top/edda")" "$(cygpath -w "$top/.edda")" >/dev/null 2>&1 ;;
    *)
      (cd "$top" && ln -s .edda edda) 2>/dev/null ;;
  esac
}
set_up_record

exit $status
